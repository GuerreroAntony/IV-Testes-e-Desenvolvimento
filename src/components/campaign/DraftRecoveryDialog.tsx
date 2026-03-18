import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

interface DraftRecoveryDialogProps {
  open: boolean;
  savedAt: number;
  onRecover: () => void;
  onDiscard: () => void;
}

export function DraftRecoveryDialog({ open, savedAt, onRecover, onDiscard }: DraftRecoveryDialogProps) {
  const timeAgo = formatDistanceToNow(new Date(savedAt), { addSuffix: true, locale: ptBR });

  return (
    <AlertDialog open={open}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Rascunho encontrado</AlertDialogTitle>
          <AlertDialogDescription>
            Existe um rascunho de campanha salvo {timeAgo}. Deseja continuar de onde parou?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onDiscard}>
            Descartar
          </AlertDialogCancel>
          <AlertDialogAction onClick={onRecover}>
            Continuar rascunho
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
