import { lazy, Suspense } from 'react';
import { Check } from 'lucide-react';
import { COSMETIC_SKINS } from '../../shared/rules';

const KestrelPreview = lazy(() => import('../game3d/KestrelPreview'));

export function OutfitSelector({ skinId, onSelect }: { skinId: string; onSelect: (id: string) => void }) {
  const skin = COSMETIC_SKINS.find(s => s.id === skinId) ?? COSMETIC_SKINS[0];
  return (
    <div className="outfit-selector">
      <div className="pilot-preview" role="img" aria-label={'Kestrel 07 · ' + skin.name}>
        <Suspense fallback={<span>Preparando el traje…</span>}>
          <KestrelPreview skinId={skin.id}/>
        </Suspense>
      </div>
      <div className="outfit-options" role="group" aria-label="Traje de Kestrel 07">
        {COSMETIC_SKINS.map(s => (
          <button type="button" key={s.id} aria-pressed={s.id === skin.id} onClick={() => onSelect(s.id)}>
            <i style={{ background: 'linear-gradient(130deg,' + s.primaryColor + ' 55%,' + s.accentColor + ' 56%)' }}/>
            {s.name}
            {s.id === skin.id && <Check size={16}/>}
          </button>
        ))}
      </div>
    </div>
  );
}
