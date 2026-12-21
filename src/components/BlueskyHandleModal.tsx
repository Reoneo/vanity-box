import { VanityBlueskyPanel } from '@/components/VanityBlueskyPanel';
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogHeader } from '@/components/ui/dialog';

interface BlueskyHandleModalProps {
  vanityName: string;
  isOpen: boolean;
  onClose: () => void;
}

/** NFT action and the dock's DNS tab use the same secure linking flow. */
export const BlueskyHandleModal = ({ vanityName, isOpen, onClose }: BlueskyHandleModalProps) => (
  <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="z-[10050] w-[calc(100%-24px)] max-w-lg max-h-[calc(100dvh-180px)] overflow-y-auto rounded-xl">
      <DialogHeader className="pr-8"><DialogTitle>Use as Bluesky handle</DialogTitle><DialogDescription>{vanityName}</DialogDescription></DialogHeader>
      <VanityBlueskyPanel preferredName={vanityName} />
    </DialogContent>
  </Dialog>
);
export default BlueskyHandleModal;
