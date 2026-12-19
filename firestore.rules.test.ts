/**
 * Payload-First Security Test Specification for FieldMate Lite Firestore Rules.
 * Run with @firebase/rules-unit-testing against the Firestore emulator when
 * verifying rule changes locally.
 */

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-user customer read', op: 'get', path: '/users/userA/customers/CUST-1', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 2, name: 'Cross-user recovery list', op: 'list', path: '/users/userA/recoveries', actor: 'userB', expect: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email spoof', op: 'create', path: '/users/userA', actor: 'userA_unverified', expect: 'PERMISSION_DENIED' },
  { id: 4, name: 'Owner ID spoofing on create', op: 'create', path: '/users/userA/customers/CUST-2', actor: 'userA', payload: { ownerId: 'userB' }, expect: 'PERMISSION_DENIED' },
  { id: 5, name: 'Shadow field injection', op: 'create', path: '/users/userA/customers/CUST-3', actor: 'userA', payload: { isAdmin: true }, expect: 'PERMISSION_DENIED' },
  { id: 6, name: 'Oversized name value poisoning', op: 'update', path: '/users/userA/customers/CUST-1', actor: 'userA', payload: { name: 'x'.repeat(5000) }, expect: 'PERMISSION_DENIED' },
  { id: 7, name: 'Invalid document ID characters', op: 'create', path: '/users/userA/customers/bad$id', actor: 'userA', expect: 'PERMISSION_DENIED' },
  { id: 8, name: 'Negative recovery amount', op: 'create', path: '/users/userA/recoveries/REC-1', actor: 'userA', payload: { amount: -500 }, expect: 'PERMISSION_DENIED' },
  { id: 9, name: 'Spoofed createdAt timestamp', op: 'create', path: '/users/userA/customers/CUST-4', actor: 'userA', payload: { createdAt: '2020-01-01T00:00:00Z' }, expect: 'PERMISSION_DENIED' },
  { id: 10, name: 'Immutable ownerId tamper on update', op: 'update', path: '/users/userA/recoveries/REC-1', actor: 'userA', payload: { ownerId: 'userB' }, expect: 'PERMISSION_DENIED' },
  { id: 11, name: 'Modify append-only audit history', op: 'update', path: '/users/userA/recoveryCustomers/FM-1/history/HIS-1', actor: 'userA', payload: { summary: 'tampered' }, expect: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphaned history without parent account', op: 'create', path: '/users/userA/recoveryCustomers/MISSING/history/HIS-2', actor: 'userA', expect: 'PERMISSION_DENIED' },
] as const;
