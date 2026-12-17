import { apiClient } from './apiClient';
import type {
  AccountAccess,
  AdminAccount,
  AuctionInput,
  AuctionRegistration,
  AuctionTerms,
  BidReceipt,
  CatalogueLot,
  ClosingSchedule,
  Dispute,
  LotInput,
  LotPhoto,
  ManagedAuction,
  ManagedLot,
  PublicationCheck,
  RegistrationStatus,
} from '../types/access';
const idPath = (id: string) => encodeURIComponent(id);
export async function getAccounts(search = '', page = 1, limit = 10) {
  return (
    await apiClient.get<AdminAccount[]>('/admin/accounts', {
      params: { search, page, limit },
    })
  ).data;
}
export async function updateAccountAccess(id: string, details: AccountAccess) {
  return (
    await apiClient.patch<AdminAccount>(
      `/admin/accounts/${idPath(id)}`,
      details,
    )
  ).data;
}
export async function getTerms(id: string) {
  return (await apiClient.get<AuctionTerms>(`/auctions/${idPath(id)}/terms`))
    .data;
}
export async function getRegistration(id: string) {
  return (
    await apiClient.get<AuctionRegistration | null>(
      `/auctions/${idPath(id)}/registration`,
    )
  ).data;
}
export async function registerForAuction(id: string, termsVersion: string) {
  return (
    await apiClient.post<AuctionRegistration>(
      `/auctions/${idPath(id)}/registration`,
      { termsVersion, accepted: true },
    )
  ).data;
}
export async function submitBid(lotId: string, amount: number) {
  return (
    await apiClient.post<BidReceipt>(`/lots/${idPath(lotId)}/bids`, { amount })
  ).data;
}
export async function openDispute(id: string, message: string) {
  return (
    await apiClient.post<Dispute>(`/auctions/${idPath(id)}/disputes`, {
      message,
    })
  ).data;
}
export async function getMyDisputes(id: string) {
  return (
    await apiClient.get<Dispute[]>(`/auctions/${idPath(id)}/disputes/mine`)
  ).data;
}
export async function getManagedAuctions() {
  return (await apiClient.get<ManagedAuction[]>('/management/auctions')).data;
}
export async function saveAuction(
  id: string | undefined,
  details: AuctionInput,
) {
  return (
    id
      ? await apiClient.patch<ManagedAuction>(
          `/management/auctions/${idPath(id)}`,
          details,
        )
      : await apiClient.post<ManagedAuction>('/management/auctions', details)
  ).data;
}
export async function getManagedLots(id: string) {
  return (
    await apiClient.get<ManagedLot[]>(`/management/auctions/${idPath(id)}/lots`)
  ).data;
}
// Sets the closing time of every lot in the auction, in lot-number order.
export async function saveClosingSchedule(
  id: string,
  schedule: ClosingSchedule,
) {
  return (
    await apiClient.put<ManagedAuction>(
      `/management/auctions/${idPath(id)}/closing-schedule`,
      schedule,
    )
  ).data;
}
export async function getPublicationCheck(id: string) {
  return (
    await apiClient.get<PublicationCheck>(
      `/management/auctions/${idPath(id)}/publication-check`,
    )
  ).data;
}
export async function publishAuction(id: string) {
  return (
    await apiClient.post<ManagedAuction>(
      `/management/auctions/${idPath(id)}/publish`,
    )
  ).data;
}
export async function getRegistrations(id: string) {
  return (
    await apiClient.get<AuctionRegistration[]>(
      `/management/auctions/${idPath(id)}/registrations`,
    )
  ).data;
}
export async function reviewRegistration(
  auctionId: string,
  id: string,
  status: Exclude<RegistrationStatus, 'pending'>,
  reason: string,
) {
  return (
    await apiClient.patch<AuctionRegistration>(
      `/management/auctions/${idPath(auctionId)}/registrations/${idPath(id)}`,
      { status, reason },
    )
  ).data;
}
export async function getDisputes(id: string) {
  return (
    await apiClient.get<Dispute[]>(
      `/management/auctions/${idPath(id)}/disputes`,
    )
  ).data;
}
export async function resolveDispute(
  auctionId: string,
  id: string,
  status: 'resolved' | 'dismissed',
  resolution: string,
) {
  return (
    await apiClient.patch<Dispute>(
      `/management/auctions/${idPath(auctionId)}/disputes/${idPath(id)}`,
      { status, resolution },
    )
  ).data;
}
export async function getCatalogueLots() {
  return (await apiClient.get<CatalogueLot[]>('/catalogue/lots')).data;
}
export async function getCatalogueAuctions() {
  return (await apiClient.get<ManagedAuction[]>('/catalogue/auctions')).data;
}
export async function saveLot(id: string | undefined, details: LotInput) {
  return (
    id
      ? await apiClient.patch<CatalogueLot>(
          `/catalogue/lots/${idPath(id)}`,
          details,
        )
      : await apiClient.post<CatalogueLot>('/catalogue/lots', details)
  ).data;
}
// Photos are uploaded first; saving the lot then attaches them by id, in order.
export async function uploadLotPhoto(file: File) {
  const data = new FormData();
  data.append('file', file);
  return (
    await apiClient.post<LotPhoto>('/catalogue/photos', data, {
      timeout: 60_000,
    })
  ).data;
}

export async function getManagementTerms(id: string) {
  return (
    await apiClient.get<AuctionTerms | null>(
      `/management/auctions/${idPath(id)}/terms`,
    )
  ).data;
}
export async function saveTerms(id: string, text: string) {
  return (
    await apiClient.put<AuctionTerms>(
      `/management/auctions/${idPath(id)}/terms`,
      { text },
    )
  ).data;
}
