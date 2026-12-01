-- ---------------------------------------------------------------------
-- 1. Close Supabase's public API
-- Supabase exposes tables in the public schema through its REST API using
-- the "anon" and "authenticated" roles. BitMarket doesn't use that API,
-- so those roles get no access at all.
-- ---------------------------------------------------------------------
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON FUNCTION accept_offer_and_transact(INT, INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR)
  FROM PUBLIC, anon, authenticated;


-- ---------------------------------------------------------------------
-- 2. END USERS: the role the web app logs in as
-- Website users never get database accounts. Every request goes through
-- the app, which connects as bitmarket_app, so these privileges are the
-- most any end user can ever do.
-- ---------------------------------------------------------------------
CREATE ROLE bitmarket_app LOGIN PASSWORD 'CHANGE_ME';
GRANT USAGE ON SCHEMA public TO bitmarket_app;

-- Accounts: sign up, read profiles, edit profile and balance. No deleting accounts.
GRANT SELECT, INSERT, UPDATE ON app_user TO bitmarket_app;

-- Marketplace data the app creates, edits and removes.
GRANT SELECT, INSERT, UPDATE, DELETE
  ON item, listing, offer, review, event, event_registration
  TO bitmarket_app;

-- Transactions are a permanent record: created at checkout and read on
-- order pages, but never changed or deleted.
GRANT SELECT, INSERT ON transaction TO bitmarket_app;

-- Needed for auto-generated ids (INSERTs and lastval()).
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO bitmarket_app;

-- Checkout runs the advanced function.
GRANT EXECUTE ON FUNCTION accept_offer_and_transact(INT, INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR)
  TO bitmarket_app;


-- ---------------------------------------------------------------------
-- 3. DEVELOPERS: two privilege levels, granted through group roles
-- ---------------------------------------------------------------------

-- Read-only: can inspect every table for debugging, but can't change
-- anything, and can't see password hashes (column-level privilege:
-- every app_user column except password_hashed).
CREATE ROLE bitmarket_dev_readonly NOLOGIN;
GRANT USAGE ON SCHEMA public TO bitmarket_dev_readonly;
GRANT SELECT (user_id, name, phone, email, is_company, is_private, platform_currency)
  ON app_user TO bitmarket_dev_readonly;
GRANT SELECT ON item, listing, offer, transaction, review, event, event_registration
  TO bitmarket_dev_readonly;

-- Admin: full control of the data and the schema.
CREATE ROLE bitmarket_dev_admin NOLOGIN;
GRANT USAGE, CREATE ON SCHEMA public TO bitmarket_dev_admin;
GRANT ALL PRIVILEGES ON ALL TABLES    IN SCHEMA public TO bitmarket_dev_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO bitmarket_dev_admin;
GRANT EXECUTE ON FUNCTION accept_offer_and_transact(INT, INT, VARCHAR, VARCHAR, VARCHAR, VARCHAR)
  TO bitmarket_dev_admin;

-- One personal login per teammate, placed in a group.
-- Adjust who gets admin vs read-only.
CREATE ROLE garrik_dev LOGIN PASSWORD 'CHANGE_ME' IN ROLE bitmarket_dev_admin;
CREATE ROLE jason_dev  LOGIN PASSWORD 'CHANGE_ME'  IN ROLE bitmarket_dev_admin;
CREATE ROLE zhi_dev    LOGIN PASSWORD 'CHANGE_ME'    IN ROLE bitmarket_dev_readonly;
CREATE ROLE danny_dev  LOGIN PASSWORD 'CHANGE_ME'  IN ROLE bitmarket_dev_readonly;


-- ---------------------------------------------------------------------
<<<<<<< HEAD
-- 4. ROW-LEVEL SECURITY: turned off
-- ---------------------------------------------------------------------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['app_user','item','listing','offer','transaction',
                           'review','event','event_registration'] LOOP
    EXECUTE format('ALTER TABLE %I DISABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;


-- ---------------------------------------------------------------------
=======
>>>>>>> 55b400457e372815ed496ed77a03286ca0f298c6
-- Examples of taking privileges away (not run; shown for the report)
-- ---------------------------------------------------------------------
-- REVOKE DELETE ON review FROM bitmarket_app;          -- users could no longer delete reviews
-- REVOKE bitmarket_dev_admin FROM jason_dev;           -- remove a teammate from the admin group
-- REVOKE SELECT ON transaction FROM bitmarket_dev_readonly;
