-- ============================================================
-- Demo donations for the reviewer / seminar wall.
-- Every row is marked with a JA-DEMO receipt so it is obvious in
-- the admin dashboard. Re-running this file is safe.
-- ============================================================

delete from public.donations where receipt_ref like 'JA-DEMO%';

insert into public.donations (
  receipt_ref, amount_paise, frequency, status, method, donor_name, donor_email,
  display_name, is_anonymous, consent_public, consent_at, impact_label,
  captured_at, payment_id, order_id, hidden, refunded_at
) values
  ('JA-DEMO01',  500000, 'one-time', 'captured', 'upi', 'Aarav Deshmukh', 'aarav.d@example.com', 'Aarav Deshmukh', false, true, now(), 'Sponsored 50 meals', now() - interval '2 hours', 'pay_demo_001', 'order_demo_001', false, null),
  ('JA-DEMO02',  250000, 'one-time', 'captured', 'card', 'Priya Kulkarni', 'priya.k@example.com', 'Priya Kulkarni', false, true, now(), 'Sponsored 25 meals', now() - interval '8 hours', 'pay_demo_002', 'order_demo_002', false, null),
  ('JA-DEMO03',  100000, 'monthly',  'captured', 'upi', 'Rohan Mehta', 'rohan.m@example.com', 'Rohan Mehta', false, true, now(), 'Sponsored 10 meals a month', now() - interval '1 day', 'pay_demo_003', 'order_demo_003', false, null),
  ('JA-DEMO04',   50000, 'one-time', 'captured', 'upi', 'Sneha Patil', 'sneha.p@example.com', 'Sneha Patil', false, true, now(), 'Sponsored 5 meals', now() - interval '1 day 4 hours', 'pay_demo_004', 'order_demo_004', false, null),
  ('JA-DEMO05', 1000000, 'one-time', 'captured', 'netbanking', 'Vikram Joshi', 'vikram.j@example.com', 'Vikram Joshi', false, true, now(), 'Sponsored 100 meals', now() - interval '2 days', 'pay_demo_005', 'order_demo_005', false, null),
  ('JA-DEMO06',  150000, 'one-time', 'captured', 'upi', 'Ananya Iyer', 'ananya.i@example.com', 'Ananya Iyer', false, true, now(), 'Sponsored 15 meals', now() - interval '3 days', 'pay_demo_006', 'order_demo_006', false, null),
  ('JA-DEMO07',  200000, 'one-time', 'captured', 'card', 'Karan Bhatia', 'karan.b@example.com', 'Karan Bhatia', false, true, now(), 'Sponsored 20 meals', now() - interval '3 days 6 hours', 'pay_demo_007', 'order_demo_007', false, null),
  ('JA-DEMO08',  500000, 'monthly',  'captured', 'upi', 'Meera Nair', 'meera.n@example.com', 'Meera Nair', false, true, now(), 'Sponsored 50 meals a month', now() - interval '4 days', 'pay_demo_008', 'order_demo_008', false, null),
  ('JA-DEMO09',   30000, 'one-time', 'captured', 'upi', 'Aditya Rane', 'aditya.r@example.com', 'Aditya Rane', false, true, now(), 'Sponsored 3 meals', now() - interval '5 days', 'pay_demo_009', 'order_demo_009', false, null),
  ('JA-DEMO10', 2500000, 'one-time', 'captured', 'netbanking', 'Ishita Sharma', 'ishita.s@example.com', 'Ishita Sharma', false, true, now(), 'Sponsored 250 meals', now() - interval '6 days', 'pay_demo_010', 'order_demo_010', false, null),
  ('JA-DEMO11',  100000, 'one-time', 'captured', 'upi', 'Nikhil Wagh', 'nikhil.w@example.com', null, true, true, now(), 'Sponsored 10 meals', now() - interval '8 days', 'pay_demo_011', 'order_demo_011', false, null),
  ('JA-DEMO12',   75000, 'one-time', 'captured', 'card', 'Tanvi Bhosale', 'tanvi.b@example.com', 'Tanvi Bhosale', false, true, now(), 'Sponsored 7 meals', now() - interval '9 days', 'pay_demo_012', 'order_demo_012', false, null),
  ('JA-DEMO13',  500000, 'one-time', 'captured', 'upi', 'Sameer Chaudhary', 'sameer.c@example.com', 'Sameer Chaudhary', false, true, now(), 'Sponsored 50 meals', now() - interval '11 days', 'pay_demo_013', 'order_demo_013', false, null),
  ('JA-DEMO14',  200000, 'monthly',  'captured', 'upi', 'Radhika Menon', 'radhika.m@example.com', 'Radhika Menon', false, true, now(), 'Sponsored 20 meals a month', now() - interval '13 days', 'pay_demo_014', 'order_demo_014', false, null),
  ('JA-DEMO15',  150000, 'one-time', 'captured', 'upi', 'Yash Thakre', 'yash.t@example.com', 'Yash Thakre', false, true, now(), 'Sponsored 15 meals', now() - interval '16 days', 'pay_demo_015', 'order_demo_015', false, null),
  ('JA-DEMO16', 1000000, 'one-time', 'captured', 'card', 'Pooja Deshpande', 'pooja.d@example.com', 'Pooja Deshpande', false, true, now(), 'Sponsored 100 meals', now() - interval '20 days', 'pay_demo_016', 'order_demo_016', false, null),
  ('JA-DEMO17',   50000, 'one-time', 'captured', 'upi', 'Omkar Sawant', 'omkar.s@example.com', 'Omkar Sawant', false, true, now(), 'Sponsored 5 meals', now() - interval '24 days', 'pay_demo_017', 'order_demo_017', false, null),
  ('JA-DEMO18',  300000, 'one-time', 'captured', 'upi', 'Devika Rao', 'devika.r@example.com', 'Devika Rao', false, true, now(), 'Sponsored 30 meals', now() - interval '27 days', 'pay_demo_018', 'order_demo_018', false, null),

  -- Edge cases the wall and the admin filters must handle correctly.
  ('JA-DEMO19',  250000, 'one-time', 'refunded', 'card', 'Devendra Kale', 'devendra.k@example.com', 'Devendra Kale', false, true, now(), 'Refunded — must not appear', now() - interval '12 days', 'pay_demo_019', 'order_demo_019', false, now() - interval '10 days'),
  ('JA-DEMO20',  100000, 'one-time', 'failed', 'upi', 'Simran Kaur', 'simran.k@example.com', 'Simran Kaur', false, true, now(), 'Failed — must not appear', null, 'pay_demo_020', 'order_demo_020', false, null),
  ('JA-DEMO21',  500000, 'one-time', 'captured', 'upi', 'Rahul Bhagat', 'rahul.b@example.com', 'Rahul Bhagat', false, true, now(), 'Hidden by moderator', now() - interval '7 days', 'pay_demo_021', 'order_demo_021', true, null),
  ('JA-DEMO22',  150000, 'one-time', 'captured', 'upi', 'Nisha Agarwal', 'nisha.a@example.com', 'Nisha Agarwal', false, false, null, 'No consent — must not appear', now() - interval '6 days', 'pay_demo_022', 'order_demo_022', false, null);

-- Sanity check: 18 rows on the public wall, 20 captured donations in stats.
select (select count(*) from public.public_donor_wall) as wall_rows,
       (select donor_count from public.public_donation_stats) as captured_donations;
