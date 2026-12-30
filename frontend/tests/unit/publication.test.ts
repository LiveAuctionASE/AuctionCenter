import { AxiosError, AxiosHeaders } from 'axios';
import { expect, it } from 'vitest';
import { apiErrorMessage } from '../../src/utils/apiError';
import { blockedProblems, problemMessage } from '../../src/utils/publication';

const lot = { id: 'l2', lotNumber: 2, title: 'Lamp' };

it('describes each problem the backend can report', () => {
  expect(
    [
      { code: 'TERMS_MISSING' },
      { code: 'AUCTION_INFO_MISSING', field: 'description' },
      { code: 'AUCTION_ENDED' },
      { code: 'NO_LOTS' },
      { code: 'LOT_NOT_READY', lot },
      { code: 'LOT_INFO_MISSING', field: 'photos', lot },
      { code: 'LOT_INFO_MISSING', field: 'conditionReport', lot },
      { code: 'LOT_INFO_MISSING', lot },
      { code: 'LOT_CLOSING_TIME_OUTSIDE_AUCTION', lot },
      { code: 'SCHEDULE_OUTDATED' },
    ].map(problemMessage),
  ).toEqual([
    'Add the auction terms.',
    'Add the auction description.',
    'The auction end time has passed. Edit the auction details to change its times.',
    'Add at least one lot to this auction.',
    'Lot 2 (Lamp) is not marked ready.',
    'Lot 2 (Lamp) has no photo.',
    'Lot 2 (Lamp) has no condition report.',
    'Lot 2 (Lamp) has no required information.',
    'Lot 2 (Lamp) closes outside the auction times. Save a closing schedule that fits the auction.',
    'Lots changed after the closing schedule was saved. Check the preview and save the schedule again.',
  ]);
});

it('names each missing lot and auction detail, and a lot without a title by its number', () => {
  const untitled = { id: 'l4', lotNumber: 4, title: ' ' };
  expect(
    [
      { code: 'LOT_INFO_MISSING', field: 'title', lot: untitled },
      { code: 'LOT_INFO_MISSING', field: 'description', lot },
      { code: 'LOT_INFO_MISSING', field: 'startingPrice', lot },
      { code: 'LOT_INFO_MISSING', field: 'estimateLow', lot },
      { code: 'LOT_INFO_MISSING', field: 'estimateHigh', lot },
      { code: 'LOT_INFO_MISSING', field: 'closesAt', lot },
      { code: 'AUCTION_INFO_MISSING', field: 'startsAt' },
      { code: 'AUCTION_INFO_MISSING', field: 'endsAt' },
    ].map(problemMessage),
  ).toEqual([
    'Lot 4 has no title.',
    'Lot 2 (Lamp) has no description.',
    'Lot 2 (Lamp) has no starting price.',
    'Lot 2 (Lamp) has no lower estimate.',
    'Lot 2 (Lamp) has no upper estimate.',
    'Lot 2 (Lamp) has no closing time.',
    'Add the auction start time.',
    'Add the auction end time.',
  ]);
});

it('shows unknown problems with the backend message or their code', () => {
  expect(problemMessage({ code: 'NEW_RULE', message: 'Add a banner.' })).toBe(
    'Add a banner.',
  );
  expect(problemMessage({ code: 'NEW_RULE' })).toBe(
    'Another requirement is not met (NEW_RULE).',
  );
  expect(problemMessage({ code: 'LOT_NOT_READY' })).toBe(
    'A lot is not marked ready.',
  );
});

function refused(data: unknown, status = 409) {
  return new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });
}

it('reads the problems sent with a refused publication', () => {
  const error = refused({
    code: 'PUBLICATION_BLOCKED',
    problems: [{ code: 'TERMS_MISSING' }, { nothing: true }, null],
  });
  expect(blockedProblems(error)).toEqual([{ code: 'TERMS_MISSING' }]);
  expect(apiErrorMessage(error)).toBe(
    'The auction is not ready to publish. Fix the problems listed below.',
  );
  expect(blockedProblems(refused({ code: 'ALREADY_PUBLISHED' }))).toBe(
    undefined,
  );
  expect(blockedProblems(new Error('offline'))).toBe(undefined);
});
