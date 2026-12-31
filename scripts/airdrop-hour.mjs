// Send HOUR to fan wallets from the treasury float wallet (fee-exempt, so it works while trading is off).
//
//   node scripts/airdrop-hour.mjs fans.txt                # dry run: validates and prints the plan
//   node scripts/airdrop-hour.mjs fans.txt --execute      # sends, after the owner approved this exact plan
//
// fans.txt: one address per line, optional amount after a comma (default 111 = Neophyte), # comments ok.
// Every send is logged to deployments/airdrops.jsonl; addresses already paid are skipped, so re-running
// after an interruption never pays twice. Moves real funds: run --execute only on explicit instruction.
import "dotenv/config";
import fs from "node:fs";
import { createPublicClient, createWalletClient, http, parseAbi, parseUnits, formatUnits, getAddress, isAddress } from "viem";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

const HOUR = "0xFC1c0FFF99845676A588CE21c28C4859F3035866";
const DEFAULT_AMOUNT = "111";
const LOG = "deployments/airdrops.jsonl";
const abi = parseAbi([
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function owner() view returns (address)",
  "function isFeeExempt(address) view returns (bool)",
]);

const [file, flag] = process.argv.slice(2);
if (!file) { console.error("usage: node scripts/airdrop-hour.mjs <fans.txt> [--execute]"); process.exit(1); }
const execute = flag === "--execute";

const paid = new Set(fs.existsSync(LOG) ? fs.readFileSync(LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.status === "success").map((e) => e.to.toLowerCase()) : []);
const plan = [];
const seen = new Set();
for (const [i, raw] of fs.readFileSync(file, "utf8").split("\n").entries()) {
  const line = raw.replace(/#.*/, "").trim();
  if (!line) continue;
  const [addr, amt = DEFAULT_AMOUNT] = line.split(",").map((s) => s.trim());
  if (!isAddress(addr)) throw new Error(`line ${i + 1}: not an address: ${addr}`);
  const to = getAddress(addr);
  if (seen.has(to)) throw new Error(`line ${i + 1}: duplicate ${to}`);
  seen.add(to);
  if (!/^\d+(\.\d+)?$/.test(amt)) throw new Error(`line ${i + 1}: bad amount ${amt}`);
  plan.push({ to, amount: amt, skip: paid.has(to.toLowerCase()) });
}

const account = privateKeyToAccount(process.env.PRIVATE_KEY);
const pub = createPublicClient({ chain: base, transport: http(process.env.BASE_RPC_URL || "https://mainnet.base.org") });
// Since 2026-12-31 the token's owner is the 2-of-3 Base Safe; the sender is the old owner key, which
// stays fee-exempt (exemption is per address), so its sends work even while trading is off.
if (!(await pub.readContract({ address: HOUR, abi, functionName: "isFeeExempt", args: [account.address] }))) throw new Error("sender is not fee-exempt; sends would revert while trading is off");

const todo = plan.filter((p) => !p.skip);
const total = todo.reduce((s, p) => s + parseUnits(p.amount, 18), 0n);
const bal = await pub.readContract({ address: HOUR, abi, functionName: "balanceOf", args: [account.address] });
const eth = await pub.getBalance({ address: account.address });
const gasEach = 60_000n * (await pub.getGasPrice());
console.log(`From ${account.address}: ${formatUnits(bal, 18)} HOUR, ${formatUnits(eth, 18)} ETH`);
for (const p of plan) console.log(`${p.skip ? "  skip (already paid)" : "  send"}  ${p.amount.padStart(8)} HOUR -> ${p.to}`);
console.log(`Total: ${formatUnits(total, 18)} HOUR to ${todo.length} wallets; est. gas ${formatUnits(gasEach * BigInt(todo.length), 18)} ETH`);
if (total > bal) throw new Error("not enough HOUR");
if (gasEach * BigInt(todo.length) > eth) throw new Error("not enough ETH for gas");
if (!execute) { console.log("Dry run only. Re-run with --execute once this exact plan is approved."); process.exit(0); }

const wallet = createWalletClient({ account, chain: base, transport: http(process.env.BASE_RPC_URL || "https://mainnet.base.org") });
for (const p of todo) {
  const hash = await wallet.writeContract({ address: HOUR, abi, functionName: "transfer", args: [p.to, parseUnits(p.amount, 18)] });
  const rc = await pub.waitForTransactionReceipt({ hash });
  const entry = { at: new Date().toISOString(), to: p.to, amount: p.amount, hash, status: rc.status };
  fs.appendFileSync(LOG, JSON.stringify(entry) + "\n");
  console.log(`${rc.status}  ${p.amount} HOUR -> ${p.to}  ${hash}`);
  if (rc.status !== "success") throw new Error("send failed; stopping");
}
