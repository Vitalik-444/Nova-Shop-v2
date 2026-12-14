UPDATE users
SET role = 'admin'
WHERE LOWER(email) = 'pidgaeckiy2008@gmail.com'
  AND role <> 'admin';
