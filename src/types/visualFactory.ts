export type VisualStatusType = 'None' | 'VisualQueued' | 'VisualGenerating' | 'VisualGenerated' | 'VisualFailed';
export type VisualAssetType = 'Image' | 'Video';
export type VisualProviderType = 'LovableAI' | 'ExternalProvider' | 'None';
export type ApprovalStatusType = 'AutoApproved' | 'NeedsReview' | 'Rejected';
export type VisualJobStatusType = 'Queued' | 'Processing' | 'Done' | 'Failed';

export interface VisualJob {
  id: string;
  content_item_id: string;
  influencer_id: string;
  status: VisualJobStatusType;
  attempts: number;
  provider: 'LovableAI' | 'ExternalProvider';
  last_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContentItemWithVisual {
  id: string;
  influencer_id: string;
  type: string;
  topic: string | null;
  media_prompt: string | null;
  status: string;
  visual_status: VisualStatusType;
  visual_asset_url: string | null;
  visual_asset_type: VisualAssetType;
  visual_provider: VisualProviderType;
  visual_error: string | null;
  needs_approval: boolean;
  approval_status: ApprovalStatusType;
  day_key: string | null;
  created_at: string;
  influencer?: {
    handle: string;
    name: string;
  };
}

export interface VisualJobWithDetails extends VisualJob {
  content_item?: ContentItemWithVisual;
  influencer?: {
    handle: string;
    name: string;
  };
}
