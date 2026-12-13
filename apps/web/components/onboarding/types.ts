// What every step gets from the guide: where Back and Skip go. Each step owns its one primary action.
export type StepProps = {
  onBack?: () => void;
  skipLabel?: string;
  onSkip?: () => void;
};
