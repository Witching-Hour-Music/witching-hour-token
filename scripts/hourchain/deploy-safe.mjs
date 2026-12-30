// Deploy Safe v1.4.1 (SafeL2 singleton, SafeProxyFactory, CompatibilityFallbackHandler) on hOUR Chain
// hour_9000-2 and create the 2-of-3 bridge-admin Safe. Fresh chain, so nothing is pre-deployed.
//
//   SAFE_ARTIFACTS=<dir with SafeL2.json etc> HOURCHAIN_RPC_URL=http://127.0.0.1:18545 \
//     node scripts/hourchain/deploy-safe.mjs
//
// Deployer key: ~/.config/hour-chain-keys/deployer.json (never .env, never the public dev0 key).
// Explicit gas on every tx: cosmos/evm v0.7.0's eth_fillTransaction estimates against genesis.
// The node needs app.toml enable-indexer = true, or receipts by hash come back null and viem waits forever.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createPublicClient, createWalletClient, http, defineChain, encodeFunctionData, getAddress, zeroAddress, decodeEventLog } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const RPC = process.env.HOURCHAIN_RPC_URL || "http://127.0.0.1:18545";
const ART = process.env.SAFE_ARTIFACTS;
if (!ART) throw new Error("SAFE_ARTIFACTS not set");
const KEYS = path.join(os.homedir(), ".config/hour-chain-keys");
const OUT = path.join(process.cwd(), "deployments/hourchain-9000-2.json");

// Owners: signer-3 (Bitwarden custody since 2026-10-14) + two fresh keys held as separate Bitwarden items.
const OWNERS = [
  "0x1e3099CdACFC8ecF0Dda292436bf4e64A71Fa273",
  JSON.parse(fs.readFileSync(path.join(KEYS, "safe-owner-a.json"))).address,
  JSON.parse(fs.readFileSync(path.join(KEYS, "safe-owner-b.json"))).address,
].map((a) => getAddress(a));
const THRESHOLD = 2n;

const chain = defineChain({ id: 9000, name: "hOUR Chain hour_9000-2", nativeCurrency: { name: "HBC", symbol: "HBC", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const account = privateKeyToAccount(JSON.parse(fs.readFileSync(path.join(KEYS, "deployer.json"))).privateKey);
const pub = createPublicClient({ chain, transport: http(RPC) });
// Base fee is 0 and the node accepts gasPrice 0. Nonce comes from the confirmed ("latest") count.
const GAS_PRICE = 0n;
const nextNonce = () => pub.getTransactionCount({ address: account.address, blockTag: "latest" });
const wallet = createWalletClient({ account, chain, transport: http(RPC) });

const find = (name) => {
  const hit = (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { const r = walk(p); if (r) return r; }
      else if (e.name === `${name}.json`) return p;
    }
  })(ART);
  if (!hit) throw new Error(`artifact ${name} not found`);
  return JSON.parse(fs.readFileSync(hit));
};

const state = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : { chainId: "hour_9000-2", evmChainId: 9000 };
const save = () => { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(state, null, 2) + "\n"); };

async function deploy(name, gas) {
  if (state[name] && (await pub.getCode({ address: state[name] }))?.length > 2) { console.log(`${name} already at ${state[name]}`); return state[name]; }
  const a = find(name);
  const hash = await wallet.deployContract({ abi: a.abi, bytecode: a.bytecode, gas, gasPrice: GAS_PRICE, nonce: await nextNonce() });
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success" || !rc.contractAddress) throw new Error(`${name} deploy failed: ${hash}`);
  const code = await pub.getCode({ address: rc.contractAddress });
  if (!code || code.length <= 2) throw new Error(`${name}: no code at ${rc.contractAddress}`);
  state[name] = rc.contractAddress; save();
  console.log(`${name} ${rc.contractAddress} (gas ${rc.gasUsed})`);
  return rc.contractAddress;
}

console.log("deployer", account.address, "balance", (await pub.getBalance({ address: account.address })).toString());
const singleton = await deploy("SafeL2", 8_000_000n);
const factory = await deploy("SafeProxyFactory", 3_000_000n);
const fallback = await deploy("CompatibilityFallbackHandler", 3_000_000n);

if (!state.bridgeAdminSafe) {
  const safeAbi = find("SafeL2").abi;
  const factoryAbi = find("SafeProxyFactory").abi;
  const initializer = encodeFunctionData({ abi: safeAbi, functionName: "setup", args: [OWNERS, THRESHOLD, zeroAddress, "0x", fallback, zeroAddress, 0n, zeroAddress] });
  const hash = await wallet.writeContract({ address: factory, abi: factoryAbi, functionName: "createProxyWithNonce", args: [singleton, initializer, 902n], gas: 1_500_000n, gasPrice: GAS_PRICE, nonce: await nextNonce() });
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error(`createProxyWithNonce failed: ${hash}`);
  const ev = rc.logs.map((l) => { try { return decodeEventLog({ abi: factoryAbi, ...l }); } catch { return null; } }).find((e) => e?.eventName === "ProxyCreation");
  state.bridgeAdminSafe = getAddress(ev.args.proxy); save();
}

const safeAbi = find("SafeL2").abi;
const [owners, threshold] = await Promise.all([
  pub.readContract({ address: state.bridgeAdminSafe, abi: safeAbi, functionName: "getOwners" }),
  pub.readContract({ address: state.bridgeAdminSafe, abi: safeAbi, functionName: "getThreshold" }),
]);
if (threshold !== THRESHOLD || owners.map((a) => getAddress(a)).sort().join() !== [...OWNERS].sort().join()) throw new Error("Safe owners/threshold mismatch");
state.bridgeAdminOwners = owners; state.bridgeAdminThreshold = Number(threshold); save();
console.log("bridge admin Safe", state.bridgeAdminSafe, `${threshold}-of-${owners.length}`, owners.join(", "));
