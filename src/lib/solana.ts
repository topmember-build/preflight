import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";

export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB";

export class SolanaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SolanaError";
  }
}

export function hasHeliusRpc(): boolean {
  return rpcUrl() !== null;
}

/** Accept HELIUS_RPC_URL or the shorter SOLANA_RPC_URL alias. */
function rpcUrl(): string | null {
  const url = process.env.HELIUS_RPC_URL ?? process.env.SOLANA_RPC_URL;
  return typeof url === "string" && url.trim().length > 0 ? url.trim() : null;
}

let cached: Connection | null = null;

function getConnection(): Connection {
  const url = rpcUrl();
  if (!url) throw new SolanaError("HELIUS_RPC_URL is not set");
  if (!cached) cached = new Connection(url, "confirmed");
  return cached;
}

export type WalletToken = {
  mint: string;
  amount: number;
  decimals: number;
};

export async function getWalletTokens(owner: string): Promise<{
  tokens: WalletToken[];
  sol: number;
}> {
  let ownerKey: PublicKey;
  try {
    ownerKey = new PublicKey(owner);
  } catch {
    throw new SolanaError("That is not a valid Solana wallet address.");
  }

  const connection = getConnection();

  const [solLamports, tokenAccounts, token2022Accounts] = await Promise.all([
    connection.getBalance(ownerKey),
    connection.getParsedTokenAccountsByOwner(ownerKey, { programId: TOKEN_PROGRAM_ID }),
    connection
      .getParsedTokenAccountsByOwner(ownerKey, { programId: TOKEN_2022_PROGRAM_ID })
      .catch(() => ({ value: [] })),
  ]);

  const byMint = new Map<string, WalletToken>();

  const accounts = [
    ...tokenAccounts.value.map((account) => ({ account, token2022: false })),
    ...token2022Accounts.value.map((account) => ({ account, token2022: true })),
  ];

  for (const { account, token2022 } of accounts) {
    const parsed = account.account.data.parsed?.info as
      | {
          mint?: string;
          tokenAmount?: { uiAmount?: number | null; uiAmountString?: string; decimals?: number };
        }
      | undefined;

    const mint = parsed?.mint;
    const tokenAmount = parsed?.tokenAmount;
    if (!mint || !tokenAmount) continue;

    const amount = Number(tokenAmount.uiAmountString ?? tokenAmount.uiAmount ?? 0);
    if (!Number.isFinite(amount) || amount <= 0) continue;

    // Token-2022 is full of one-off NFTs. They cannot be sold into a pool and
    // would otherwise flood the price lookups and hide the real positions.
    if (token2022 && Number(tokenAmount.decimals ?? 0) === 0 && amount <= 1) continue;

    const existing = byMint.get(mint);
    if (existing) {
      existing.amount += amount;
    } else {
      byMint.set(mint, {
        mint,
        amount,
        decimals: Number(tokenAmount.decimals ?? 0),
      });
    }
  }

  return {
    tokens: [...byMint.values()],
    sol: solLamports / LAMPORTS_PER_SOL,
  };
}
