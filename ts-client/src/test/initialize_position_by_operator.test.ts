import { BN } from "@coral-xyz/anchor";
import {
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { Keypair, PublicKey, TransactionInstruction } from "@solana/web3.js";
import { DLMM } from "../dlmm";

describe("initializePositionByOperator", () => {
  it.each([
    [TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID],
    [TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID],
  ])(
    "derives a PDA owner's token-X ATA with X program %s",
    async (xProgram, yProgram) => {
      const tokenXMint = Keypair.generate().publicKey;
      const [owner] = PublicKey.findProgramAddressSync(
        [Buffer.from("position-owner")],
        Keypair.generate().publicKey,
      );
      const operator = Keypair.generate().publicKey;
      const captured: { ownerTokenX?: PublicKey } = {};
      const programId = Keypair.generate().publicKey;
      const instance = {
        pubkey: Keypair.generate().publicKey,
        program: {
          programId,
          provider: {
            connection: {
              getLatestBlockhash: async () => ({
                blockhash: "11111111111111111111111111111111",
                lastValidBlockHeight: 1,
              }),
            },
          },
          methods: {
            initializePositionByOperator: () => ({
              accountsPartial: (accounts: { ownerTokenX: PublicKey }) => {
                captured.ownerTokenX = accounts.ownerTokenX;
                return {
                  transaction: async () =>
                    new TransactionInstruction({
                      keys: [],
                      programId,
                      data: Buffer.alloc(0),
                    }),
                };
              },
            }),
          },
        },
        lbPair: { tokenXMint },
        tokenX: { owner: xProgram },
        tokenY: { owner: yProgram },
      };

      await DLMM.prototype.initializePositionByOperator.call(
        instance as unknown as DLMM,
        {
          lowerBinId: new BN(1),
          positionWidth: new BN(1),
          owner,
          feeOwner: Keypair.generate().publicKey,
          base: Keypair.generate().publicKey,
          operator,
          payer: operator,
          lockReleasePoint: new BN(0),
        },
      );

      expect(captured.ownerTokenX).toEqual(
        getAssociatedTokenAddressSync(tokenXMint, owner, true, xProgram),
      );
      expect(captured.ownerTokenX).not.toEqual(
        getAssociatedTokenAddressSync(tokenXMint, owner, true, yProgram),
      );
    },
  );
});
