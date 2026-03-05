-- Enable auth
-- LawnIQ Schema: Seasonal Revenue Intelligence for Landscaping

-- Businesses table
CREATE TABLE businesses (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name text NOT NULL,
  location text,
  services_offered text[] DEFAULT '{}',
  hourly_rate numeric DEFAULT 0,
  monthly_overhead numeric DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Properties (clients/properties served)
CREATE TABLE properties (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  client_name text NOT NULL,
  address text,
  lot_size_sqft numeric DEFAULT 0,
  service_type text NOT NULL, -- mowing, landscaping, snow_removal, irrigation, hardscaping, tree_care, fertilizing, cleanup
  frequency text DEFAULT 'weekly', -- weekly, biweekly, monthly, seasonal, one_time
  price_per_visit numeric DEFAULT 0,
  contract_months integer[] DEFAULT '{}', -- which months are active [3,4,5,6,7,8,9,10]
  status text DEFAULT 'active', -- active, at_risk, cancelled, prospect
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Service logs (actual work performed)
CREATE TABLE service_logs (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  property_id uuid REFERENCES properties(id) ON DELETE CASCADE NOT NULL,
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  service_date date NOT NULL,
  service_type text NOT NULL,
  hours_spent numeric DEFAULT 0,
  material_cost numeric DEFAULT 0,
  amount_charged numeric DEFAULT 0,
  paid boolean DEFAULT false,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Expenses (monthly overhead, equipment, etc.)
CREATE TABLE expenses (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_id uuid REFERENCES businesses(id) ON DELETE CASCADE NOT NULL,
  month integer NOT NULL, -- 1-12
  year integer NOT NULL,
  category text NOT NULL, -- equipment, fuel, insurance, marketing, labor, supplies, vehicle, other
  amount numeric DEFAULT 0,
  description text,
  recurring boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- RLS Policies
ALTER TABLE businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own businesses" ON businesses FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Business owners access properties" ON properties FOR ALL USING (
  business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
);
CREATE POLICY "Business owners access logs" ON service_logs FOR ALL USING (
  business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
);
CREATE POLICY "Business owners access expenses" ON expenses FOR ALL USING (
  business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
);
