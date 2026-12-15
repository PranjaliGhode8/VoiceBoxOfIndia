export const POST_TYPES = [
    { value: "COMPLAINT", label: "Complaint" },
    { value: "SUGGESTION", label: "Suggestion" },
    { value: "APPRECIATION", label: "Appreciation" },
    { value: "PUBLIC_CONCERN", label: "Public Concern" },
] as const;

export type PostTypeValue = (typeof POST_TYPES)[number]["value"];

export const POST_CATEGORIES = [
    "Roads and Infrastructure",
    "Water Supply",
    "Electricity",
    "Sanitation and Waste",
    "Public Transport",
    "Healthcare",
    "Education",
    "Environment",
    "Public Safety",
    "Other",
] as const;

export const SETTLEMENT_TYPES = ["URBAN", "RURAL"] as const;
export type SettlementTypeValue = (typeof SETTLEMENT_TYPES)[number];

export const POST_TYPE_LABELS: Record<string, string> = {
    COMPLAINT: "Complaint",
    SUGGESTION: "Suggestion",
    APPRECIATION: "Appreciation",
    PUBLIC_CONCERN: "Public Concern",
};

export const RESOLUTION_STATUS_LABELS: Record<string, string> = {
    NOT_ASSESSED: "Not Assessed",
    OPEN: "Open",
    IN_PROGRESS: "In Progress",
    REFERRED: "Referred",
    RESOLVED: "Resolved",
    CLOSED: "Closed",
};

export const MODERATION_STATUS_LABELS: Record<string, string> = {
    PENDING_REVIEW: "Pending Review",
    PUBLISHED: "Published",
    REJECTED: "Rejected",
    HIDDEN: "Hidden",
};

export const TITLE_MIN_LENGTH = 5;
export const TITLE_MAX_LENGTH = 120;
export const DESCRIPTION_MIN_LENGTH = 20;
export const DESCRIPTION_MAX_LENGTH = 5000;

export const COMMENT_MIN_LENGTH = 2;
export const COMMENT_MAX_LENGTH = 1000;
export const AUTHOR_NAME_MAX_LENGTH = 60;

export const REPORT_REASONS = [
    "Spam or misleading",
    "Abusive or harassing language",
    "Personal or private information (doxxing)",
    "Duplicate or irrelevant",
    "Other",
] as const;
