import { Modal } from "@mantine/core";
import { ComposeForm } from "./ComposeForm";

interface ComposeModalProps {
  opened: boolean;
  onClose: () => void;
}

export function ComposeModal({ opened, onClose }: ComposeModalProps) {
  return (
    // Kept mounted so a draft survives closing the modal without posting.
    <Modal opened={opened} onClose={onClose} title="Compose" size="lg" keepMounted>
      <ComposeForm onPosted={onClose} />
    </Modal>
  );
}
