import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'

// eslint-disable-next-line react/prop-types
export default function ExperienceStepper({ defaultValue = 0, error, disabled = false }) {
  const clamp = number => Math.min(40, Math.max(0, Math.trunc(Number(number) || 0)))
  const [value, setValue] = useState(() => clamp(defaultValue))
  return <div className="grid content-start gap-1.5 text-sm font-medium text-slate-700">
    <label htmlFor="yearsOfExperience">Years of experience</label>
    <div className="experience-stepper">
      <button type="button" aria-label="Decrease years of experience" disabled={disabled || Number(value) <= 0} onClick={() => setValue(clamp(Number(value) - 1))}><Minus size={20} aria-hidden="true"/></button>
      <input type="hidden" name="yearsOfExperience" value={clamp(value)}/>
      <input id="yearsOfExperience" type="text" inputMode="numeric" role="spinbutton" aria-valuemin={0} aria-valuemax={40} aria-valuenow={clamp(value)} aria-valuetext={Number(value) === 0 ? 'Trainee' : `${value} ${Number(value) === 1 ? 'year' : 'years'}`} value={value === 0 ? 'Trainee' : value} onFocus={event => event.target.select()} onChange={event => { const next = event.target.value; if (/^\d*$/.test(next)) setValue(next === '' ? '' : clamp(next)) }} onBlur={() => setValue(clamp(value))} onKeyDown={event => { if (['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) { event.preventDefault(); setValue(event.key === 'Home' ? 0 : event.key === 'End' ? 40 : clamp(Number(value) + (event.key === 'ArrowUp' ? 1 : -1))) } }} disabled={disabled} aria-invalid={!!error} aria-describedby={error ? 'yearsOfExperience-error' : undefined}/>
      <button type="button" aria-label="Increase years of experience" disabled={disabled || Number(value) >= 40} onClick={() => setValue(clamp(Number(value) + 1))}><Plus size={20} aria-hidden="true"/></button>
    </div>
    {error && <span id="yearsOfExperience-error" className="text-xs text-rose-600">{error}</span>}
  </div>
}
