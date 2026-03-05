import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wqiyazcnpchblggpzkxl.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxaXlhemNucGNoYmxnZ3B6a3hsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI2Njg5NDcsImV4cCI6MjA4ODI0NDk0N30.ITbRh4GVkf-YUB1qAnFkooO18N5F4lqMQCLPLmFd_PE';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
