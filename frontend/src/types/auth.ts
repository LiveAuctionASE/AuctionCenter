export type Role = 'bidder' | 'seller' | 'admin';

export type User = {
  id: string;
  name: string;
  roles: Role[];
};

export type LoginDetails = {
  email: string;
  password: string;
};

export type RegisterDetails = {
  name: string;
  email: string;
  password: string;
};

export type ResetPasswordDetails = {
  token: string;
  password: string;
};
