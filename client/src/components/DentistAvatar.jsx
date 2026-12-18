import { useState } from 'react'
import PropTypes from 'prop-types'
import { UserRound } from 'lucide-react'

export default function DentistAvatar({ src, name, className = '', iconSize = 23 }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const showPhoto = Boolean(src?.trim()) && src !== failedSrc

  return <span className={`dentist-avatar ${className}`} role="img" aria-label={`${name} profile photo`}>
    {showPhoto
      ? <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailedSrc(src)} />
      : <UserRound size={iconSize} aria-hidden="true" />}
  </span>
}

DentistAvatar.propTypes = {
  src: PropTypes.string,
  name: PropTypes.string.isRequired,
  className: PropTypes.string,
  iconSize: PropTypes.number,
}
