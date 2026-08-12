import { useParams } from 'react-router-dom';
import { ConciergeLeadDetailView } from '@/components/concierge-lead-detail';
import {
  addAdminConciergeFollowUp,
  addAdminConciergeNegotiationLog,
  addAdminConciergeNote,
  addAdminConciergeRecommendation,
  addAdminConciergeSiteVisit,
  addAdminConciergeTask,
  assignAdminConciergeLead,
  bulkAddAdminConciergeRecommendations,
  convertAdminConciergeLead,
  rebookAdminConciergeLead,
  fetchAdminConciergeLead,
  fetchAdminConciergeSuggestions,
  searchAdminConciergeVenues,
  shareAdminConciergeShortlist,
  updateAdminConciergeFollowUp,
  updateAdminConciergeLead,
  updateAdminConciergeLeadStatus,
  updateAdminConciergeRecommendation,
  updateAdminConciergeSiteVisit,
  updateAdminConciergeTask,
} from '@/lib/concierge-leads';
import { fetchLeadExecutives } from '@/lib/lead-staff';

export function ConciergeLeadDetailPage() {
  const { id = '' } = useParams();

  return (
    <ConciergeLeadDetailView
      leadId={id}
      backTo="/concierge-leads"
      backLabel="Back to concierge leads"
      actions={{
        load: fetchAdminConciergeLead,
        updateStatus: updateAdminConciergeLeadStatus,
        updateLead: updateAdminConciergeLead,
        assign: assignAdminConciergeLead,
        loadAssignees: async () => {
          const rows = await fetchLeadExecutives();
          return rows.map((r) => ({
            id: r.id,
            firstName: r.firstName,
            lastName: r.lastName,
            email: r.email,
            status: r.status,
          }));
        },
        addNote: addAdminConciergeNote,
        addFollowUp: addAdminConciergeFollowUp,
        updateFollowUp: updateAdminConciergeFollowUp,
        addTask: addAdminConciergeTask,
        updateTask: updateAdminConciergeTask,
        addSiteVisit: addAdminConciergeSiteVisit,
        updateSiteVisit: updateAdminConciergeSiteVisit,
        addNegotiationLog: addAdminConciergeNegotiationLog,
        searchVenues: searchAdminConciergeVenues,
        loadSuggestions: fetchAdminConciergeSuggestions,
        bulkAddRecommendations: bulkAddAdminConciergeRecommendations,
        shareShortlist: shareAdminConciergeShortlist,
        addRecommendation: addAdminConciergeRecommendation,
        updateRecommendation: updateAdminConciergeRecommendation,
        convert: convertAdminConciergeLead,
        rebook: rebookAdminConciergeLead,
      }}
    />
  );
}
