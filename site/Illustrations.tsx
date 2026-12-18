function Spark({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${size})`}
    fill="#fff" strokeWidth="1.6" d="M0-11Q1-1 9 0Q1 1 0 11Q-1 1-9 0Q-1-1 0-11Z" />
}

function Coins() {
  return <>
    <defs>
      <linearGradient id="coin-edge">
        <stop stopColor="#41bf8d" />
        <stop offset=".12" stopColor="#9cf1c5" />
        <stop offset=".35" stopColor="#50dca0" />
        <stop offset=".68" stopColor="#25ac7c" />
        <stop offset=".92" stopColor="#138566" />
        <stop offset="1" stopColor="#54d4a2" />
      </linearGradient>
    </defs>
    <ellipse fill="#286f56" opacity=".17" stroke="none" cx="176" cy="168" rx="95" ry="21" />
    <g fill="url(#coin-edge)">
      {[6,5,4,3,2,1,0].map(level =>
        <g key={level} transform={`translate(${144 + ([0,0,4,3,-2,-2,0][level] ?? 0)} ${66 + 12 * level})`}>
          <path d="M-53 0v12a53 24 0 0 0 106 0V0Z" />
          <path d="M-47 13v6m8-1v6m11-2v6m12-4v6m13-5v6m14-7v6m13-8v6m11-9v6m10-11v6" strokeWidth="1.35" opacity=".53" />
          <ellipse rx="53" ry="24" fill="#abffd4" />
        </g>
      )}
    </g>
    <ellipse cx="144" cy="66" rx="42" ry="16.5" fill="#66dfaa" strokeWidth="1.4" />
    <path d="M100 57q21-15 60-11m-27 40q31 4 52-10" stroke="white" strokeWidth="3" fill="none" />
    <path d="M126 57 144 65 162 57M144 65v11M128 66h32M128 71h32" stroke="#115940" strokeWidth="3" fill="none"/>
    <g transform="translate(212 133) rotate(17)">
      <path fill="#edae31" d="M0-52h-10a40 52 0 0 0 0 104H0Z" />
      <path strokeWidth="1.25" opacity=".7" d="M-29-43h9m-18 10h9m-15 10h10m-14 11h10M-49 0h9m-8 12h10m-6 11h9m-3 10h9m-1 10h9"/>
      <ellipse rx="40" ry="52" fill="#ffdf76" />
      <ellipse rx="31" ry="42" fill="#ffca48" strokeWidth="1.5"/>
      <path d="M-34-16Q-28-42-8-46m29 31 6-10M8 47q15-5 21-23" fill="none" stroke="#fff5be" strokeWidth="3.5"/>
      <path d="M11-14C5-24-12-20-12-10C-12 4 12-4 12 10C12 22-6 23-12 14M0-27v54" fill="none" strokeWidth="5.5"/>
    </g>
    <Spark x={226} y={54} size={1.05}/><Spark x={67} y={101} size={.78}/>
    <Spark x={262} y={85} size={.56}/>
  </>
}

function Checklist() {
  return <>
    <ellipse cx="181" cy="179" rx="92" ry="15" fill="#614399" opacity=".16" stroke="none"/>
    <g transform="translate(121 25) matrix(1 .21 -.16 .94 0 0)">
      <rect x="-5" y="6" width="118" height="149" rx="12" fill="#7c59c1"/>
      <rect width="118" height="149" rx="12" fill="#ae8ff4"/>
      <rect x="10" y="12" width="98" height="126" rx="5" fill="#fffefa"/>
      <path d="M34 6h12a13 13 0 0 1 26 0h12v17H34Z" fill="#7452b0"/>
      <path d="M34 2h12a13 13 0 0 1 26 0h12v16H34Z" fill="#e4d7ff"/>
      <circle cx="59" cy="0" r="4" fill="#faf8ff" strokeWidth="1.7"/>
      {[35,66,97].map(y =>
        <g transform={`translate(20 ${y})`} key={y}>
          <rect width="17" height="17" rx="4" fill="#d7c4ff" strokeWidth="1.7"/>
          <path d="m4 8 4 4 9-12" strokeWidth="2.7" fill="none" />
          <path d="M28 4h44" strokeWidth="3"/>
          <path d="M28 13h30" stroke="#b29ccf" strokeWidth="3"/>
        </g>
      )}
    </g>
    <g transform="translate(223 149) rotate(-12)">
      <circle cy="5" cx="-3" r="35" fill="#4ba884"/>
      <circle r="35" fill="#76efb6"/>
      <path d="M-26-8Q-22-23-8-26" fill="none" stroke="#d7ffec" strokeWidth="3"/>
      <path d="m-15 1 10 11 21-23" fill="none" strokeWidth="7"/>
    </g>
    <Spark x={80} y={69}/><Spark x={257} y={87} size={.68}/>
    <Spark x={66} y={100} size={.52}/>
  </>
}

function Cube({ x, y, top, left, right }: {
  x: number; y: number; top: string; left: string; right: string
}) {
  return <g transform={`translate(${x} ${y})`}>
    <path d="M0-37 36-19 0-1-36-19Z" fill={top}/>
    <path d="M-36-19 0-1V38L-36 20Z" fill={left}/>
    <path d="M36-19 0-1V38L36 20Z" fill={right}/>
    <path d="m-29-18 28 14 25-12M-32-12v25" stroke="white" strokeWidth="2.4" opacity=".77" fill="none"/>
    <path d="m7 28 23-12" strokeWidth="2" fill="none" opacity=".3"/>
  </g>
}

function Blocks() {
  return <>
    <g fill="#4c87b4" stroke="none" opacity=".17">
      {[97,243].map(x => <path key={x} transform={`translate(${x} 176)`} d="M-38-3 0 16 51-8 13-26Z"/>)}
    </g>
    <path d="M104 143 170 110 236 143M170 110V73" strokeWidth="13" fill="none"/>
    <path d="M104 142 170 109 236 142M170 109V73" stroke="#fbfdff" strokeWidth="8" fill="none"/>
    <circle cx="170" cy="110" r="8" fill="#fcfcff"/>
    <Cube x={170} y={64} top="#caf3ff" left="#7fcaff" right="#388bea"/>
    <Cube x={97} y={141} top="#f7fdff" left="#c8eaff" right="#80bbf5"/>
    <Cube x={243} y={141} top="#aed7ff" left="#6baeff" right="#4774db"/>
    <Spark x={98} y={66} size={.8}/><Spark x={240} y={58}/><Spark x={257} y={80} size={.5}/>
  </>
}

export function Illustration({ theme }: { theme: string }) {
  return <svg viewBox="0 0 340 220" stroke="#172c29" strokeWidth="2.25"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {theme === 'mint' ? <Coins/> : theme === 'lilac' ? <Checklist/> : <Blocks/>}
  </svg>
}
