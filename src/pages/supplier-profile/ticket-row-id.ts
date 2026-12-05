/* DOM ids of the profile's openable rows, so focus can go back to the row that
   opened a side panel when the panel closes. */
export const ticketRowId = (ticketId: string) => `profile-ticket-${ticketId}`;
export const docRowId = (docId: string) => `profile-doc-${docId}`;
export const contractRowId = (contractId: string) => `profile-contract-${contractId}`;
export const activityRowId = (entryId: string) => `profile-activity-${entryId}`;
