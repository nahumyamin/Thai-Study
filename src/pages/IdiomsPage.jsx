import { IDIOMS, IDIOMS_INTRO } from '../data/culture.js';
import { Separator } from '@/components/ui/separator';
import { useRomaji } from '../context/RomajiContext.jsx';
import SpeakButton from '@/components/SpeakButton.jsx';
import { useOpenItem } from '@/lib/useOpenItem.js';

// ── Illustration PNGs ─────────────────────────────────────────────
import imgWater         from '/idioms/water.png';
import imgMachete       from '/idioms/machete.png';
import imgTigerCroc     from '/idioms/tiger-croc.png';
import imgSweetSour     from '/idioms/sweet-sour.png';
import imgFrogShell     from '/idioms/frog-shell.png';
import imgTwoBirds      from '/idioms/two-birds.png';
import imgCow           from '/idioms/cow.png';
import imgSquint        from '/idioms/squint.png';
import imgBuddha        from '/idioms/buddha.png';
import imgGingerGalangal from '/idioms/ginger-galangal.png';
import imgChicken       from '/idioms/chicken.png';
import imgSugarAnts     from '/idioms/sugar-ants.png';

const ILLUSTRATIONS = {
  'น้ำขึ้นให้รีบตัก':                imgWater,
  'ช้าๆ ได้พร้าเล่มงาม':              imgMachete,
  'หนีเสือปะจระเข้':                  imgTigerCroc,
  'ปากหวานก้นเปรี้ยว':                imgSweetSour,
  'กบในกะลา':                        imgFrogShell,
  'ยิงปืนนัดเดียวได้นกสองตัว':        imgTwoBirds,
  'รักวัวให้ผูก รักลูกให้ตี':          imgCow,
  'เข้าเมืองตาหลิ่ว ต้องหลิ่วตาตาม': imgSquint,
  'ปิดทองหลังพระ':                    imgBuddha,
  'ขิงก็ราข่าก็แรง':                  imgGingerGalangal,
  'ไก่งามเพราะขน คนงามเพราะแต่ง':    imgChicken,
  'น้ำตาลใกล้มด':                    imgSugarAnts,
};

// ── Idiom card ────────────────────────────────────────────────────
function IdiomCard({ idiom, id }) {
  const imgSrc = ILLUSTRATIONS[idiom.thai];
  const { showRomaji } = useRomaji();

  return (
    <div id={id} tabIndex={-1} className="scroll-mt-32 rounded-lg border border-border bg-card flex flex-col overflow-hidden">
      {/* Illustration banner */}
      <div className="h-48 overflow-hidden" style={{ backgroundColor: '#f2e8d9' }}>
        {imgSrc
          ? <img src={imgSrc} alt={idiom.literal} className="w-full h-full object-cover object-top" />
          : null}
      </div>

      <div className="p-5 flex flex-col gap-3 flex-1">
        {/* Thai + romanisation + speaker */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-thai-display text-2xl text-foreground leading-snug mb-0.5">
              {idiom.thai}
            </div>
            {showRomaji && <div className="text-xs italic text-muted-foreground">{idiom.rom}</div>}
          </div>
          <SpeakButton text={idiom.thai} />
        </div>

        {/* Literal */}
        <div className="flex gap-2 text-sm">
          <span className="text-xs font-semibold text-muted-foreground shrink-0 pt-px w-12">
            Literal
          </span>
          <span className="text-muted-foreground italic leading-snug">"{idiom.literal}"</span>
        </div>

        <Separator />

        {/* Meaning */}
        <p className="text-sm text-foreground leading-relaxed flex-1">{idiom.meaning}</p>

        {/* English equivalent */}
        <div className="flex items-center gap-2 pt-1">
          <span className="text-xs font-semibold text-muted-foreground shrink-0">
            cf.
          </span>
          <span className="text-xs text-primary-ink font-medium">"{idiom.equivalent}"</span>
        </div>
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────
export default function IdiomsPage() {
  useOpenItem('idiom');
  return (
    <div className="max-w-[1200px] mx-auto px-5 py-8">
      <h1 className="text-3xl font-serif font-normal mb-1">
        Thai <em className="text-primary-ink not-italic font-medium">Idioms</em>
      </h1>
      <p className="text-xs font-bold text-muted-foreground mb-1">สำนวนไทย</p>
      <Separator className="mb-5" />
      <p className="text-sm text-muted-foreground leading-relaxed mb-8 max-w-[68ch]">
        {IDIOMS_INTRO}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {IDIOMS.map((idiom, i) => (
          <IdiomCard key={idiom.thai} id={`idiom-${i + 1}`} idiom={idiom} />
        ))}
      </div>
    </div>
  );
}
