import {
  Compass,
  HandMetal,
  Layers,
  ShieldAlert,
  AlertTriangle,
  ArrowRight,
  Info,
  Sparkles
} from 'lucide-react';
import {
  BEGINNER_PIECE_ANATOMY,
  BEGINNER_CORE_TRIGGERS,
  BEGINNER_PARITY_CHECKLIST,
  SIMPLIFIED_CFOP_LEARNING_ORDER,
  FULL_CFOP_MASTERY_ROADMAP,
  ROUX_MASTERY_ROADMAP,
  ZZ_EO_RECOGNITION_RULE,
  ZZ_MASTERY_ROADMAP,
  triggerToLesson,
  type Lesson
} from '@/data/academy';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CollapsibleDrawer } from './AcademyPrimitives';

interface AcademyReferencesProps {
  courseId: string;
  onSelectLesson: (lesson: Lesson) => void;
}

interface GenericRoadmapItem {
  order: number;
  title: string;
  priorityTag: string;
  why: string;
  recommendedOrder: string;
}

function RoadmapGrid({ steps }: { steps: GenericRoadmapItem[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 gap-3.5 pt-2">
      {steps.map((step) => (
        <Card key={step.order} className="p-4 flex flex-col gap-2.5 h-full">
          <div className="flex flex-col gap-2.5 h-full">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full theme-tint-bg border theme-tint-border font-mono text-[11px] font-bold text-slate-900 dark:text-white flex items-center justify-center shrink-0">
                {String(step.order).padStart(2, '0')}
              </span>
              <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-gray-300">
                {step.priorityTag}
              </span>
            </div>

            <h4 className="font-display font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-snug">
              {step.title}
            </h4>

            <p className="text-xs text-slate-500 dark:text-gray-400 leading-relaxed">
              {step.why}
            </p>

            <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-3 py-2 text-[11px] text-slate-700 dark:text-gray-300 leading-relaxed mt-auto">
              <strong className="font-semibold text-slate-900 dark:text-white">Path: </strong>
              <span>{step.recommendedOrder}</span>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function AcademyReferences({ courseId, onSelectLesson }: AcademyReferencesProps) {
  if (courseId === 'beginner') {
    return (
      <div className="space-y-3">
        <CollapsibleDrawer
          title="Piece Anatomy & Core Triggers"
          subtitle="Fixed centers, edges, corners, and the 4-move Right & Left triggers"
          badgeText="Fundamentals"
          icon={<HandMetal className="w-4 h-4" />}
        >
          <div className="space-y-4 pt-2">
            <div className="grid grid-cols-1 md:grid-cols-6 md:[&>*]:col-span-2 md:[&>*:last-child:nth-child(3n)]:col-span-2 md:[&>*:last-child:nth-child(3n+1)]:col-span-6 md:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 md:[&>*:last-child:nth-child(3n+2)]:col-span-3 gap-3">
              {BEGINNER_PIECE_ANATOMY.map((piece) => (
                <Card key={piece.type} className="p-4 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                    <h4 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                      {piece.type}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-gray-400 leading-relaxed">
                    {piece.description}
                  </p>
                </Card>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 gap-3.5">
              {BEGINNER_CORE_TRIGGERS.map((trigger) => (
                <Card key={trigger.id} className="p-4 h-full">
                  <div className="flex flex-col justify-between gap-3.5 h-full">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white">
                          {trigger.name}
                        </h4>
                        <Badge
                          variant="outline"
                          className="text-[11px] font-mono px-2.5 py-0.5 theme-tint-bg theme-tint-border text-slate-700 dark:text-gray-200"
                        >
                          4 Moves
                        </Badge>
                      </div>

                      <div className="space-y-1.5">
                        {trigger.finger_mechanics.map((line, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2 text-xs text-slate-600 dark:text-gray-300 leading-relaxed"
                          >
                            <span className="w-5 h-5 rounded-full theme-tint-bg border theme-tint-border font-mono text-[10px] font-bold text-slate-900 dark:text-white flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{line}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-3.5 py-2 font-mono text-xs font-semibold text-slate-900 dark:text-white flex-1 text-center sm:text-left">
                        {trigger.algorithm}
                      </div>
                      <Button
                        type="button"
                        variant="glow"
                        size="sm"
                        onClick={() => onSelectLesson(triggerToLesson(trigger))}
                        className="sm:!w-auto shrink-0"
                      >
                        <span>Practice in 3D</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </CollapsibleDrawer>

        <CollapsibleDrawer
          title="Hardware Parity Checklist"
          subtitle="Diagnose unsolvable states caused by flipped edges, swapped corners, or twists"
          badgeText="3 Checks"
          icon={<ShieldAlert className="w-4 h-4" />}
        >
          <div className="grid grid-cols-1 md:grid-cols-6 md:[&>*]:col-span-2 md:[&>*:last-child:nth-child(3n)]:col-span-2 md:[&>*:last-child:nth-child(3n+1)]:col-span-6 md:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 md:[&>*:last-child:nth-child(3n+2)]:col-span-3 gap-3 pt-2">
            {BEGINNER_PARITY_CHECKLIST.map((item) => (
              <div
                key={item.phase}
                className="rounded-2xl p-4 space-y-2 border border-rose-500/25 bg-rose-500/[0.06]"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-500 dark:text-rose-400 shrink-0 mt-0.5" />
                  <h4 className="font-display font-semibold text-xs sm:text-[13px] text-slate-900 dark:text-white leading-snug">
                    {item.phase}
                  </h4>
                </div>
                <p className="text-xs text-slate-700 dark:text-gray-300 leading-relaxed">
                  <strong className="font-semibold text-rose-600 dark:text-rose-400">Symptom: </strong>
                  {item.symptom}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-gray-400 leading-relaxed">
                  <strong className="font-semibold text-slate-800 dark:text-gray-200">Fix: </strong>
                  {item.cause_and_fix}
                </p>
              </div>
            ))}
          </div>
        </CollapsibleDrawer>
      </div>
    );
  }

  if (courseId === 'simplified-cfop') {
    return (
      <CollapsibleDrawer
        title="Mastery Roadmap"
        subtitle="Recommended learning order: F2L first, Bottom Cross, 2-Look OLL, and 2-Look PLL"
        badgeText="4 Steps"
        icon={<Compass className="w-4 h-4" />}
      >
        <div className="grid grid-cols-1 md:grid-cols-2 md:[&>*:last-child:nth-child(odd)]:col-span-2 gap-3.5 pt-2">
          {SIMPLIFIED_CFOP_LEARNING_ORDER.map((step) => (
            <Card key={step.order} className="p-4 h-full">
              <div className="flex flex-col gap-2.5 h-full">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full theme-tint-bg border theme-tint-border font-mono text-[11px] font-bold text-slate-900 dark:text-white flex items-center justify-center shrink-0">
                    {String(step.order).padStart(2, '0')}
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-gray-300">
                    {step.priorityTag}
                  </span>
                </div>

                <h4 className="font-display font-semibold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-snug">
                  {step.title}
                </h4>

                <p className="text-xs text-slate-500 dark:text-gray-400 leading-relaxed">
                  {step.whyFirst}
                </p>

                {step.coreMechanic && step.coreMechanic.length > 0 && (
                  <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl p-3 space-y-1.5">
                    <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-400">
                      4-Step Replacement-Edge Mechanic
                    </div>
                    {step.coreMechanic.map((line, idx) => (
                      <p key={idx} className="text-[11px] text-slate-700 dark:text-gray-300 leading-relaxed">
                        {line}
                      </p>
                    ))}
                  </div>
                )}

                {step.troubleshooting && (
                  <div className="bg-slate-100/80 dark:bg-black/30 border border-slate-200/80 dark:border-white/10 rounded-xl px-3 py-2 flex items-start gap-2 text-[11px] text-slate-700 dark:text-gray-300 leading-relaxed mt-auto">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-primary" />
                    <span>{step.troubleshooting}</span>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      </CollapsibleDrawer>
    );
  }

  if (courseId === 'cfop') {
    return (
      <CollapsibleDrawer
        title="Mastery Roadmap"
        subtitle="1-Look PLL (21) → Full F2L (41) → 1-Look OLL (57) → 8-Move Cross & Cross+1"
        badgeText="4 Steps"
        icon={<Compass className="w-4 h-4" />}
      >
        <RoadmapGrid steps={FULL_CFOP_MASTERY_ROADMAP} />
      </CollapsibleDrawer>
    );
  }

  if (courseId === 'roux') {
    return (
      <CollapsibleDrawer
        title="Mastery Roadmap"
        subtitle="Blockbuilding FB + SB → LSE → 2-Look CMLL Bridge → Full 1-Look CMLL (42)"
        badgeText="4 Steps"
        icon={<Compass className="w-4 h-4" />}
      >
        <RoadmapGrid steps={ROUX_MASTERY_ROADMAP} />
      </CollapsibleDrawer>
    );
  }

  if (courseId === 'zz') {
    return (
      <div className="space-y-3">
        <CollapsibleDrawer
          title="EO Recognition Rules"
          subtitle="Reference orientation, good-edge identification, and F/B quarter-turn flip rule"
          badgeText="Quick Ref"
          icon={<Sparkles className="w-4 h-4" />}
        >
          <div className="grid grid-cols-1 md:grid-cols-6 md:[&>*]:col-span-2 md:[&>*:last-child:nth-child(3n)]:col-span-2 md:[&>*:last-child:nth-child(3n+1)]:col-span-6 md:[&>*:nth-last-child(2):nth-child(3n+1)]:col-span-3 md:[&>*:last-child:nth-child(3n+2)]:col-span-3 gap-3 pt-2">
            <Card className="p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-700 dark:text-white">
                <Layers className="w-3.5 h-3.5 text-primary" />
                <span>Reference</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                {ZZ_EO_RECOGNITION_RULE.reference}
              </p>
            </Card>
            <Card className="p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-700 dark:text-white">
                <Compass className="w-3.5 h-3.5 text-primary" />
                <span>Good Edge Rule</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                {ZZ_EO_RECOGNITION_RULE.goodEdgeCheck}
              </p>
            </Card>
            <Card className="p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-700 dark:text-white">
                <Info className="w-3.5 h-3.5 text-primary" />
                <span>Flip Rule</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                {ZZ_EO_RECOGNITION_RULE.flipRule}
              </p>
            </Card>
          </div>
        </CollapsibleDrawer>

        <CollapsibleDrawer
          title="Mastery Roadmap"
          subtitle="EOline → Rotationless ZZF2L → 2-Look Bridge → Full COLL (40) + EPLL (4)"
          badgeText="4 Steps"
          icon={<Compass className="w-4 h-4" />}
        >
          <RoadmapGrid steps={ZZ_MASTERY_ROADMAP} />
        </CollapsibleDrawer>
      </div>
    );
  }

  return null;
}