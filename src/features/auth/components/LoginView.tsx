import { LoginForm } from "./LoginForm";

interface LoginViewProps {
  callbackUrl: string;
}

export function LoginView({ callbackUrl }: LoginViewProps) {
  return <LoginForm callbackUrl={callbackUrl} />;
}
