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
    <DialogContent className="profile-editor profile-editor-panel profile-editor-scroll z-[10050] w-[calc(100%-24px)] max-w-lg max-h-[calc(100dvh-180px)] gap-0 overflow-y-auto rounded-3xl p-0">
      <DialogHeader className="border-b border-border/15 bg-muted/20 p-5 pr-12 text-left"><DialogTitle>Use as Bluesky handle</DialogTitle><DialogDescription className="font-mono text-xs">{vanityName}</DialogDescription></DialogHeader>
      <div className="p-4 sm:p-5"><VanityBlueskyPanel preferredName={vanityName} /></div>
    </DialogContent>
  </Dialog>
);
export default BlueskyHandleModal;
