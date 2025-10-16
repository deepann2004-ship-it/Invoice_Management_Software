'use client';

import Image from 'next/image'
import { useRouter } from 'next/navigation';
import { LogoutConfirmation } from "@/components/ui/logout-confirmation"

export default function Header() {
  const router = useRouter()

  const handleLogout = async () => {
    try {
      // Clear the authentication cookie
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      
      if (response.ok) {
        // Force a full page reload to clear any client-side state
        // Add logout=true to prevent auto-redirect
        window.location.href = '/login?logout=true';
      } else {
        console.error('Logout failed');
        window.location.href = '/login?logout=true';
      }
    } catch (error) {
      console.error('Logout error:', error);
      window.location.href = '/login?logout=true';
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-sm">
      <div className="container flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center">
          <a href="/" className="flex items-center space-x-3">
            <Image
              src="/fortumarsLogo1.png"
              alt="Fortumars"
              width={36}
              height={36}
              priority
              className="h-9 w-auto"
            />
            <span className="text-lg font-bold text-foreground">Invoice App</span>
          </a>
        </div>
        <div className="flex items-center gap-4">
          <LogoutConfirmation onLogout={handleLogout} />
        </div>
      </div>
    </header>
  )
}
