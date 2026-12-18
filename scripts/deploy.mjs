// Deploy QmsPulseRegistry to QMS Testnet 2 (chain ID 19480).
// Prerequisite: the wallet in ../.wallet.json holds test QMS from
// https://faucet.testnet.qms.finance (browser PoW + captcha, 10 QMS/request).
// Usage: node scripts/deploy.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let ethers;
try {
  ethers = require('ethers');
} catch {
  // Fallback: ethers already installed for the KRAIN testnet project.
  ethers = require('/home/hatch/workspace/krain-testnet/node_modules/ethers');
}
const { JsonRpcProvider, Wallet, ContractFactory, formatEther } = ethers;

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RPC = 'https://rpc.testnet.qms.finance';
const CHAIN_ID = 19480n;

const walletData = JSON.parse(readFileSync(join(root, '.wallet.json'), 'utf8'));
const artifact = JSON.parse(
  readFileSync(join(root, 'contracts', 'QmsPulseRegistry.json'), 'utf8'),
);

const provider = new JsonRpcProvider(RPC);
const network = await provider.getNetwork();
if (network.chainId !== CHAIN_ID) {
  throw new Error(`unexpected chainId ${network.chainId}, expected ${CHAIN_ID}`);
}

const signer = new Wallet(walletData.privateKey, provider);
const balance = await provider.getBalance(signer.address);
console.log('deployer', signer.address);
console.log('balance', formatEther(balance), 'QMS');
if (balance === 0n) {
  console.error(
    'BLOCKED: balance is 0. Claim test QMS first at ' +
      'https://faucet.testnet.qms.finance (paste the deployer address, ' +
      'complete the captcha, Start Mining, wait for the 10 QMS payout).',
  );
  process.exit(2);
}

const deploymentPath = join(root, 'contracts', 'deployment.json');
if (existsSync(deploymentPath) && !process.argv.includes('--force')) {
  console.error('deployment.json already exists; pass --force to redeploy.');
  process.exit(3);
}

const factory = new ContractFactory(artifact.abi, artifact.bytecode, signer);
const contract = await factory.deploy();
const deployTx = contract.deploymentTransaction();
console.log('deploy tx', deployTx.hash);
await contract.waitForDeployment();
const address = await contract.getAddress();
const receipt = await provider.getTransactionReceipt(deployTx.hash);
const code = await provider.getCode(address);
console.log('contract', address);
console.log('block', receipt.blockNumber, 'status', receipt.status);
console.log('code bytes', (code.length - 2) / 2);
console.log('explorer', `https://testnet.qmsscan.io/address/${address}`);

writeFileSync(
  deploymentPath,
  JSON.stringify(
    {
      contractName: 'QmsPulseRegistry',
      address,
      deployTxHash: deployTx.hash,
      blockNumber: receipt.blockNumber,
      deployer: signer.address,
      chainId: 19480,
      rpc: RPC,
      explorer: `https://testnet.qmsscan.io/address/${address}`,
      deployedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + '\n',
);
console.log('wrote contracts/deployment.json');
