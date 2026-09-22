import type { Position } from './lib/repertoire';

export function ChordBox({ chord, positions }: { chord: string; positions: Position[] }) {
  const frets = positions.map(p => p[1]).filter(f => f > 0);
  const minFret = frets.length > 0 ? Math.min(...frets) : 1;
  const maxFret = frets.length > 0 ? Math.max(...frets) : 4;
  
  const startFret = maxFret <= 4 ? 1 : Math.max(1, minFret);
  const endFret = startFret + 3; // 4 frets shown

  const strings = [6, 5, 4, 3, 2, 1]; // Left to right
  
  const width = 120;
  const height = 160;
  const stringSpacing = width / 5;
  const fretSpacing = height / 4;

  const playedStrings = new Set(positions.map(p => p[0]));

  return (
    <div className="chord-box-container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '2rem' }}>
      <h2 style={{ fontSize: '2.5rem', marginBottom: '1rem', color: 'var(--foreground)' }}>{chord}</h2>
      <svg width={width + 40} height={height + 40} style={{ overflow: 'visible' }}>
        {/* Nut or Top line */}
        <line x1={0} y1={0} x2={width} y2={0} stroke="var(--foreground, #222)" strokeWidth={startFret === 1 ? 6 : 2} />
        
        {/* Fret label if startFret > 1 */}
        {startFret > 1 && (
          <text x={-25} y={fretSpacing / 2 + 5} fontSize="16" fill="var(--foreground, #222)" fontWeight="bold">
            {startFret}fr
          </text>
        )}

        {/* Frets */}
        {[1, 2, 3, 4].map(f => (
          <line key={f} x1={0} y1={f * fretSpacing} x2={width} y2={f * fretSpacing} stroke="var(--foreground, #222)" strokeWidth={2} />
        ))}

        {/* Strings */}
        {strings.map((str, i) => {
          const x = i * stringSpacing;
          const pos = positions.find(p => p[0] === str);
          
          return (
            <g key={str}>
              <line x1={x} y1={0} x2={x} y2={height} stroke="var(--foreground, #222)" strokeWidth={2} />
              
              {/* String markers above nut */}
              {!playedStrings.has(str) ? (
                <text x={x} y={-15} fontSize="18" fill="var(--error-color, #d44638)" textAnchor="middle" fontWeight="bold">×</text>
              ) : pos?.[1] === 0 ? (
                <text x={x} y={-15} fontSize="18" fill="var(--foreground, #222)" textAnchor="middle">○</text>
              ) : null}

              {/* Fingering dot */}
              {pos && pos[1] > 0 && pos[1] >= startFret && pos[1] <= endFret && (
                <g transform={`translate(${x}, ${(pos[1] - startFret) * fretSpacing + fretSpacing / 2})`}>
                  <circle cx={0} cy={0} r={12} fill="var(--primary-color, #4a90e2)" />
                  {pos[2] && (
                    <text x={0} y={5} fontSize="14" fill="white" textAnchor="middle" fontWeight="bold">
                      {pos[2]}
                    </text>
                  )}
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
