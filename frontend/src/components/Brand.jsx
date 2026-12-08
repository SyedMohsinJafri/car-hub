import React from 'react'

function BrandContent() {
  return (
    <>
      <svg className="brand-emblem" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M32.8 9.2A17.2 17.2 0 1 0 40.1 24" />
        <path d="M10.8 27.1h25.7l-2.7-7.5H16.1l-5.3 7.5Z" />
        <path d="m16.1 19.6 4.2-5h8l5.5 5M16.2 27.2v3.1m15.1-3.1v3.1" />
        <circle cx="17.3" cy="30.3" r="2.1" />
        <circle cx="30.2" cy="30.3" r="2.1" />
      </svg>
      <span className="brand-wordmark"><strong>CARHUB</strong><small>PRESTIGE MOBILITY</small></span>
    </>
  )
}

export default function Brand({ onClick, className = '' }) {
  const classes = `brand ${className}`.trim()
  return onClick
    ? <button className={classes} onClick={onClick} aria-label="CARHUB home"><BrandContent /></button>
    : <div className={classes}><BrandContent /></div>
}
