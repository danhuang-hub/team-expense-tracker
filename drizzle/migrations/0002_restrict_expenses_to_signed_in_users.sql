DROP POLICY "App users can submit pending expenses" ON public.expenses;
DROP POLICY "App users can view expenses" ON public.expenses;
DROP POLICY "App users can update expense status" ON public.expenses;
DROP POLICY "App users can delete expenses" ON public.expenses;

REVOKE ALL ON public.expenses FROM anon;
GRANT SELECT, INSERT, DELETE ON public.expenses TO authenticated;
GRANT UPDATE (status) ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;

CREATE POLICY "Signed-in users can view expenses"
ON public.expenses
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Signed-in users can submit pending expenses"
ON public.expenses
FOR INSERT
TO authenticated
WITH CHECK (
  status = 'Pending'
  AND char_length(btrim(title)) BETWEEN 1 AND 200
  AND amount > 0
);

CREATE POLICY "Signed-in users can update expense status"
ON public.expenses
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (status IN ('Pending', 'Approved', 'Rejected'));

CREATE POLICY "Signed-in users can delete expenses"
ON public.expenses
FOR DELETE
TO authenticated
USING (true);