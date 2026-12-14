export type ForgotPasswordInputDTO = {
  email: string;
};

export type ResetPasswordInputDTO = {
  email: string;
  code: string;
  newPassword: string;
};
