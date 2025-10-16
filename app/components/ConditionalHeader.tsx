'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import Header from './Header'

export default function ConditionalHeader() {
  const pathname = usePathname()
  
  useEffect(() => {
    const main = document.querySelector('main')
    if (main) {
      if (pathname === '/login') {
        main.className = 'min-h-screen'
      } else {
        main.className = 'min-h-[calc(100vh-4rem)]'
      }
    }
  }, [pathname])
  
  // Don't show header on login page
  if (pathname === '/login') {
    return null
  }
  
  return <Header />
}
