import { useParams } from 'react-router-dom';
import { ConciergeLeadDetailView } from '@/components/concierge-lead-detail';
import {
  addMyConciergeFollowUp,
  addMyConciergeNegotiationLog,
  addMyConciergeNote,
  addMyConciergeRecommendation,
  addMyConciergeSiteVisit,
  addMyConciergeTask,
  bulkAddMyConciergeRecommendations,
  claimConciergeLead,
  convertMyConciergeLead,
  rebookMyConciergeLead,
  fetchMyConciergeLead,
  fetchMyConciergeSuggestions,
  searchMyConciergeVenues,
  shareMyConciergeShortlist,
  updateMyConciergeFollowUp,
  updateMyConciergeLead,
  updateMyConciergeLeadStatus,
  updateMyConciergeRecommendation,
  updateMyConciergeSiteVisit,
  updateMyConciergeTask,
} from '@/lib/concierge-leads';

export function LeadPortalLeadDetailPage() {
  const { id = '' } = useParams();

  return (
    <ConciergeLeadDetailView
      leadId={id}
      backTo="/lead-portal/leads"
      backLabel="Back to my leads"
      requireOwnership
      actions={{
        load: fetchMyConciergeLead,
        updateStatus: updateMyConciergeLeadStatus,
        updateLead: updateMyConciergeLead,
        claim: claimConciergeLead,
        addNote: addMyConciergeNote,
        addFollowUp: addMyConciergeFollowUp,
        updateFollowUp: updateMyConciergeFollowUp,
        addTask: addMyConciergeTask,
        updateTask: updateMyConciergeTask,
        addSiteVisit: addMyConciergeSiteVisit,
        updateSiteVisit: updateMyConciergeSiteVisit,
        addNegotiationLog: addMyConciergeNegotiationLog,
        searchVenues: searchMyConciergeVenues,
        loadSuggestions: fetchMyConciergeSuggestions,
        bulkAddRecommendations: bulkAddMyConciergeRecommendations,
        shareShortlist: shareMyConciergeShortlist,
        addRecommendation: addMyConciergeRecommendation,
        updateRecommendation: updateMyConciergeRecommendation,
        convert: convertMyConciergeLead,
        rebook: rebookMyConciergeLead,
      }}
    />
  );
}
