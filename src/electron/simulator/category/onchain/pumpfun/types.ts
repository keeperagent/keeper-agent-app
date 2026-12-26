export type CreateTokenMetadata = {
  name: string;
  symbol: string;
  description: string;
  file?: Blob;
  twitter?: string;
  telegram?: string;
  website?: string;
};

export type PriorityFee = {
  unitLimit: number;
  unitPrice: number;
};
