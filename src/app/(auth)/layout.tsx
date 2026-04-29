// Auth pages have their own layout without top nav
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
