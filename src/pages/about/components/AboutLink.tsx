import type { PropsWithChildren } from 'react'
import { Link, type LinkProps } from 'react-router'

export function AboutLink({ children, ...props }: PropsWithChildren<LinkProps>) {
  return (
    <Link {...props} className="text-purple-primary hover:text-purple-hover">
      {children}
    </Link>
  )
}
