import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// Routes that require authentication
const PROTECTED_ROUTES = ['/dashboard', '/messages', '/notifications', '/events/create', '/setup-profile', '/organizer-access']
const ADMIN_ROUTES = ['/admin']
const AUTH_ROUTES = ['/login', '/register', '/reset-password']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Skip auth check entirely for purely public routes — saves ~400ms per request
  const matches = (route: string) => pathname === route || pathname.startsWith(`${route}/`)
  const isAdminRoute = ADMIN_ROUTES.some(matches)
  const isProtected = PROTECTED_ROUTES.some(matches) || isAdminRoute || pathname === '/profile' || /^\/events\/[^/]+\/payment\/?$/.test(pathname)
  const isAuthRoute = AUTH_ROUTES.some(r => pathname.startsWith(r))

  if (!isProtected && !isAuthRoute) {
    return NextResponse.next({ request })
  }

  // Create Supabase client for proxy
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const redirectWithCookies = (url: URL) => {
    const redirect = NextResponse.redirect(url)
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie))
    return redirect
  }

  // Redirect unauthenticated users from protected routes
  if (!user) {
    if (isProtected) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.search = ''
      url.searchParams.set('redirectTo', pathname + request.nextUrl.search)
      return redirectWithCookies(url)
    }
  }

  // Redirect authenticated users away from auth pages
  if (user && AUTH_ROUTES.some(r => pathname.startsWith(r))) {
    return redirectWithCookies(new URL('/', request.url))
  }

  // Check admin access
  if (user && isProtected) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_banned')
      .eq('user_id', user.id)
      .single()

    if (!profile || profile.is_banned || (isAdminRoute && profile.role !== 'admin')) {
      return redirectWithCookies(new URL('/', request.url))
    }
    if (matches('/events/create') && !['organizer', 'verified_organizer', 'admin'].includes(profile.role)) {
      return redirectWithCookies(new URL('/organizer-access', request.url))
    }
  }

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons/|screenshots/|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
