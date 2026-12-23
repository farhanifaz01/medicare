import React from 'react';
import {
  HeartPulse,
  Brain,
  Baby,
  Sparkles,
  Bone,
  Stethoscope,
  Eye,
  Smile,
  Activity,
} from 'lucide-react';

const ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  HeartPulse,
  Brain,
  Baby,
  Sparkles,
  Bone,
  Stethoscope,
  Eye,
  Smile,
  Activity,
};

export const SpecialtyIcon: React.FC<{ name: string; className?: string }> = ({
  name,
  className = 'h-6 w-6',
}) => {
  const Icon = ICON_MAP[name] || Stethoscope;
  return <Icon className={className} />;
};
