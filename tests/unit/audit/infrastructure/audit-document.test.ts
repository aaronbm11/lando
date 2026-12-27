import {
  toDocument,
  toRecord,
} from '../../../../src/audit/infrastructure/audit-document';
import {
  ID_1,
  recordOf,
  WITH_TARGET,
  WITHOUT_TARGET,
} from '../../../support/audit-records';

const DATE = '2026-01-02T10:00:00.000Z';

describe('audit document', () => {
  it('uses the id as _id and stores the original request as text', () => {
    expect(toDocument(recordOf(ID_1, DATE))).toEqual({
      _id: ID_1,
      createdAt: new Date(DATE),
      request: WITH_TARGET.request,
      originalRequest: JSON.stringify(WITH_TARGET.originalRequest),
      result: { x: 0, y: 40 },
    });
  });

  it.each([
    ['with a target', WITH_TARGET],
    ['without a target', WITHOUT_TARGET],
  ])('restores a record %s', (_case, calculation) => {
    const record = recordOf(ID_1, DATE, calculation);

    expect(toRecord(toDocument(record))).toEqual(record);
  });
});
