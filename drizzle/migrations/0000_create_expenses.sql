CREATE TABLE public.expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  category text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  expense_date date NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT INSERT ON public.expenses TO anon;
GRANT INSERT ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "App users can submit pending expenses"
ON public.expenses
FOR INSERT
TO anon, authenticated
WITH CHECK (
  status = 'Pending'
  AND char_length(btrim(title)) BETWEEN 1 AND 200
  AND amount > 0
);