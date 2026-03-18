import { InfluencerAvatar } from "@/components/ui/InfluencerAvatar";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Check, Users, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export interface Influencer {
  id: string;
  name: string;
  handle: string;
  profile_photo_url: string | null;
  niche?: string | null;
}

export interface InfluencerCommand {
  influencer_id: string;
  action?: string;
  expression?: string;
}

interface InfluencerSelectorProps {
  influencers: Influencer[];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  influencerCommands: InfluencerCommand[];
  onCommandsChange: (commands: InfluencerCommand[]) => void;
}

export function InfluencerSelector({
  influencers,
  selectedIds,
  onSelectionChange,
  influencerCommands,
  onCommandsChange,
}: InfluencerSelectorProps) {
  const isMultipleAvailable = influencers.length > 1;
  const isCollab = selectedIds.length > 1;

  const toggleInfluencer = (id: string) => {
    if (influencers.length === 1) return; // Can't deselect single influencer
    
    const isSelected = selectedIds.includes(id);
    let newSelection: string[];
    
    if (isSelected) {
      // Don't allow deselecting the last one
      if (selectedIds.length === 1) return;
      newSelection = selectedIds.filter(sid => sid !== id);
    } else {
      newSelection = [...selectedIds, id];
    }
    
    onSelectionChange(newSelection);
    
    // Update commands to match selection
    const newCommands = newSelection.map(sid => {
      const existing = influencerCommands.find(c => c.influencer_id === sid);
      return existing || { influencer_id: sid };
    });
    onCommandsChange(newCommands);
  };

  const updateCommand = (influencerId: string, field: 'action' | 'expression', value: string) => {
    const newCommands = influencerCommands.map(cmd => 
      cmd.influencer_id === influencerId 
        ? { ...cmd, [field]: value }
        : cmd
    );
    // Ensure command exists
    if (!newCommands.find(c => c.influencer_id === influencerId)) {
      newCommands.push({ influencer_id: influencerId, [field]: value });
    }
    onCommandsChange(newCommands);
  };

  const getCommand = (influencerId: string): InfluencerCommand => {
    return influencerCommands.find(c => c.influencer_id === influencerId) || { influencer_id: influencerId };
  };

  // Single influencer - auto-selected, show simple read-only card
  if (!isMultipleAvailable && influencers.length === 1) {
    const inf = influencers[0];
    return (
      <div className="space-y-4">
        <Label className="font-medium">Influenciador da Campanha</Label>
        <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
          <InfluencerAvatar
            photoUrl={inf.profile_photo_url}
            name={inf.name}
            size="md"
          />
          <div className="flex-1">
            <p className="font-medium">{inf.name}</p>
            <p className="text-sm text-muted-foreground">@{inf.handle}</p>
            {inf.niche && (
              <Badge variant="secondary" className="mt-1 text-xs">
                {inf.niche}
              </Badge>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Multiple influencers - checkbox selection for collab
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <Label className="font-medium">Influenciadores da Campanha *</Label>
          <p className="text-sm text-muted-foreground mt-1">
            Selecione um ou mais influenciadores para aparecer na mesma peça
          </p>
        </div>
        {isCollab && (
          <Badge variant="default" className="gap-1.5">
            <Users className="h-3 w-3" />
            Collab ({selectedIds.length})
          </Badge>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {influencers.map((inf) => {
          const isSelected = selectedIds.includes(inf.id);
          const command = getCommand(inf.id);
          
          return (
            <div
              key={inf.id}
              className={`rounded-lg border-2 transition-all ${
                isSelected
                  ? "border-primary bg-primary/5"
                  : "border-muted hover:border-primary/30"
              }`}
            >
              {/* Selection Header */}
              <button
                type="button"
                onClick={() => toggleInfluencer(inf.id)}
                className="w-full flex items-center gap-3 p-4 text-left"
              >
                <Checkbox
                  checked={isSelected}
                  className="h-5 w-5"
                />
                <InfluencerAvatar
                  photoUrl={inf.profile_photo_url}
                  name={inf.name}
                  size="sm"
                />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{inf.name}</p>
                  <p className="text-sm text-muted-foreground truncate">
                    @{inf.handle}
                  </p>
                </div>
                {inf.niche && (
                  <Badge variant="secondary" className="text-xs">
                    {inf.niche}
                  </Badge>
                )}
              </button>

              {/* Per-influencer commands (only shown when selected in collab mode) */}
              {isSelected && isCollab && (
                <div className="px-4 pb-4 pt-2 border-t border-muted space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Info className="h-3.5 w-3.5" />
                    <span>Instruções específicas para {inf.name.split(' ')[0]}</span>
                  </div>
                  
                  <div className="space-y-2">
                    <Label className="text-xs font-normal">
                      O que este influenciador deve estar fazendo? (opcional)
                    </Label>
                    <Input
                      placeholder="Ex: segurando o produto, olhando para a câmera"
                      value={command.action || ''}
                      onChange={(e) => updateCommand(inf.id, 'action', e.target.value)}
                      className="text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-normal">
                      O que este influenciador deve comunicar ou expressar? (opcional)
                    </Label>
                    <Input
                      placeholder="Ex: empolgação, confiança, explicando o benefício"
                      value={command.expression || ''}
                      onChange={(e) => updateCommand(inf.id, 'expression', e.target.value)}
                      className="text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isCollab && (
        <div className="p-3 bg-primary/10 rounded-lg">
          <p className="text-sm text-primary">
            <strong>Modo Collab:</strong> Todos os influenciadores selecionados aparecerão juntos na mesma peça. 
            Cada campanha ainda consome apenas 1 crédito por peça aprovada.
          </p>
        </div>
      )}
    </div>
  );
}
