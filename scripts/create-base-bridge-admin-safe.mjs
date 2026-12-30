// Create the 2-of-3 bridge-admin Safe on Base MAINNET (owner of the replacement HourBridgeVault).
// The first vault (0x2AcB…6140, 2026-10-13) ended up owned by the CREATE2 deployer proxy, so its
// signers can never be rotated; this Safe owns the replacement. Same owners as hOUR Chain's admin Safe.
//
//   node scripts/create-base-bridge-admin-safe.mjs
//
// Spends a little real ETH gas from `treasury` (CDP). Owner-approved 2026-12-30.
import { createPublicClient, createWalletClient, http, encodeFunctionData, decodeEventLog, getAddress, zeroAddress, parseAbi } from "viem";
import { base } from "viem/chains";
import { loadCdpAccount } from "./relayer/cdp-signer.mjs";

const TREASURY = "0x736b1d28344e02A3CC3A680669BDDA3cf7Ec215c";
// Canonical Safe v1.4.1 deployments (safe-deployments), present on Base.
const SAFE_L2 = "0x29fcB43b46531BcA003ddC8FCB67FFE91900C762";
const FACTORY = "0x4e1DCf7AD4e460CfD30791CCC4F9c8a4f820ec67";
const FALLBACK = "0xfd0732Dc9E303f09fCEf3a7388Ad10A83459Ec99";
const OWNERS = [
  "0x1e3099CdACFC8ecF0Dda292436bf4e64A71Fa273", // signer-3 (Bitwarden)
  "0x4DdAb8e29554e8EDE28fE659cf3E6e18871907bC", // safe-owner-a (Bitwarden)
  "0xC7116155148c9591E02e05e3b45FC8f00757B28a", // safe-owner-b (Bitwarden)
].map((a) => getAddress(a));
const THRESHOLD = 2n;
const SALT_NONCE = 8453902n;

const safeAbi = parseAbi([
  "function setup(address[] _owners, uint256 _threshold, address to, bytes data, address fallbackHandler, address paymentToken, uint256 payment, address paymentReceiver)",
  "function getOwners() view returns (address[])",
  "function getThreshold() view returns (uint256)",
]);
const factoryAbi = parseAbi([
  "function createProxyWithNonce(address _singleton, bytes initializer, uint256 saltNonce) returns (address proxy)",
  "event ProxyCreation(address indexed proxy, address singleton)",
]);

const pub = createPublicClient({ chain: base, transport: http("https://mainnet.base.org") });
const wallet = createWalletClient({ account: loadCdpAccount(TREASURY), chain: base, transport: http("https://mainnet.base.org") });

for (const [n, a] of [["SafeL2", SAFE_L2], ["factory", FACTORY], ["fallback", FALLBACK]]) {
  const code = await pub.getCode({ address: a });
  if (!code || code === "0x") throw new Error(`canonical ${n} missing on Base at ${a}`);
}

const initializer = encodeFunctionData({ abi: safeAbi, functionName: "setup", args: [OWNERS, THRESHOLD, zeroAddress, "0x", FALLBACK, zeroAddress, 0n, zeroAddress] });
const data = encodeFunctionData({ abi: factoryAbi, functionName: "createProxyWithNonce", args: [SAFE_L2, initializer, SALT_NONCE] });
const gas = await pub.estimateGas({ account: TREASURY, to: FACTORY, data });
console.log("treasury balance", (await pub.getBalance({ address: TREASURY })).toString(), "wei; gas estimate", gas.toString());

const hash = await wallet.sendTransaction({ to: FACTORY, data, gas: (gas * 130n) / 100n });
console.log("tx", hash);
const rc = await pub.waitForTransactionReceipt({ hash });
if (rc.status !== "success") throw new Error(`createProxyWithNonce reverted: ${hash}`);
const ev = rc.logs.filter((l) => l.address.toLowerCase() === FACTORY.toLowerCase())
  .map((l) => { try { return decodeEventLog({ abi: factoryAbi, ...l }); } catch { return null; } })
  .find((e) => e?.eventName === "ProxyCreation");
const safe = getAddress(ev.args.proxy);

const [owners, threshold] = await Promise.all([
  pub.readContract({ address: safe, abi: safeAbi, functionName: "getOwners" }),
  pub.readContract({ address: safe, abi: safeAbi, functionName: "getThreshold" }),
]);
if (threshold !== THRESHOLD || owners.map((a) => getAddress(a)).sort().join() !== [...OWNERS].sort().join()) {
  throw new Error(`Safe ${safe} owners/threshold mismatch`);
}
console.log(`BASE_BRIDGE_ADMIN=${safe}  (${threshold}-of-${owners.length}, gas used ${rc.gasUsed})`);
