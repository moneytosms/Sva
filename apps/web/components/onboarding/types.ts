// What every step gets from the guide: where Back, Next and Skip go.
export type StepProps = {
  onBack?: () => void;
  onNext: () => void;
  skipLabel: string;
  onSkip: () => void;
};
