export type Role = 'bidder' | 'seller' | 'admin';

export type User = {
  id: string;
  name: string;
  roles: Role[];
};
