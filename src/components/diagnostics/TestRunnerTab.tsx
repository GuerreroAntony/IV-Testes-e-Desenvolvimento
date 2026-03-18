import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Play, Zap, Brain, Factory, Calendar, Globe, Database, CheckCircle, AlertTriangle, XCircle, RotateCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  useRunSchemaCheck,
  useRunSeedCheck,
  useRunPersonaCheck,
  useRunContentCheck,
  useRunSchedulerCheck,
  useRunLanguageCheck,
  useRunDailyRunner,
  DiagnosticsResult,
  useSaveDiagnosticsRun,
} from "@/hooks/useDiagnostics";

interface TestResult {
  name: string;
  result: 'PASS' | 'WARN' | 'FAIL' | 'PENDING';
  details: string;
  affectedRecords?: string[];
}

export function TestRunnerTab() {
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [currentTest, setCurrentTest] = useState<string | null>(null);

  const schemaCheck = useRunSchemaCheck();
  const seedCheck = useRunSeedCheck();
  const personaCheck = useRunPersonaCheck();
  const contentCheck = useRunContentCheck();
  const schedulerCheck = useRunSchedulerCheck();
  const languageCheck = useRunLanguageCheck();
  const dailyRunner = useRunDailyRunner();
  const saveDiagnostics = useSaveDiagnosticsRun();

  const updateResult = (name: string, result: TestResult) => {
    setTestResults(prev => {
      const existing = prev.findIndex(r => r.name === name);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = result;
        return updated;
      }
      return [...prev, result];
    });
  };

  const runFullTestSuite = async () => {
    setIsRunning(true);
    setTestResults([]);
    const allResults: DiagnosticsResult[] = [];

    try {
      // T1: Schema check
      setCurrentTest('Schema Check');
      updateResult('T1: Schema Check', { name: 'T1: Schema Check', result: 'PENDING', details: 'Running...' });
      const schemaResult = await schemaCheck.mutateAsync();
      allResults.push(schemaResult);
      updateResult('T1: Schema Check', { 
        name: 'T1: Schema Check', 
        result: schemaResult.status, 
        details: schemaResult.details 
      });

      // T2: Seed check
      setCurrentTest('Seed Check');
      updateResult('T2: Seed Check', { name: 'T2: Seed Check', result: 'PENDING', details: 'Running...' });
      const seedResult = await seedCheck.mutateAsync();
      allResults.push(seedResult);
      updateResult('T2: Seed Check', { 
        name: 'T2: Seed Check', 
        result: seedResult.status, 
        details: seedResult.details 
      });

      // T3: Persona generation check
      setCurrentTest('Persona Check');
      updateResult('T3: Persona Check', { name: 'T3: Persona Check', result: 'PENDING', details: 'Running...' });
      const personaResult = await personaCheck.mutateAsync();
      
      // Auto-generate missing personas
      if (personaResult.affectedRecords && personaResult.affectedRecords.length > 0) {
        updateResult('T3: Persona Check', { 
          name: 'T3: Persona Check', 
          result: 'PENDING', 
          details: `Generating personas for: ${personaResult.affectedRecords.join(', ')}` 
        });

        for (const handle of personaResult.affectedRecords) {
          try {
            const { data: influencer } = await supabase
              .from('influencers')
              .select('id')
              .eq('handle', handle)
              .single();

            if (influencer) {
              await supabase.functions.invoke('generate-persona', {
                body: { influencerId: influencer.id }
              });
            }
          } catch (e) {
            console.error(`Failed to generate persona for ${handle}:`, e);
          }
        }

        // Re-check after generation
        const recheckPersona = await personaCheck.mutateAsync();
        allResults.push(recheckPersona);
        updateResult('T3: Persona Check', { 
          name: 'T3: Persona Check', 
          result: recheckPersona.status, 
          details: recheckPersona.details + '\n(Auto-generated missing personas)' 
        });
      } else {
        allResults.push(personaResult);
        updateResult('T3: Persona Check', { 
          name: 'T3: Persona Check', 
          result: personaResult.status, 
          details: personaResult.details 
        });
      }

      // T4: Content generation check
      setCurrentTest('Content Check');
      updateResult('T4: Content Check', { name: 'T4: Content Check', result: 'PENDING', details: 'Running...' });
      
      // Trigger content generation for all active
      await supabase.functions.invoke('generate-content', {
        body: { action: 'generateAll' }
      });

      const contentResult = await contentCheck.mutateAsync();
      allResults.push(contentResult);
      updateResult('T4: Content Check', { 
        name: 'T4: Content Check', 
        result: contentResult.status, 
        details: contentResult.details 
      });

      // T5: Scheduler check
      setCurrentTest('Scheduler Check');
      updateResult('T5: Scheduler Check', { name: 'T5: Scheduler Check', result: 'PENDING', details: 'Running...' });
      
      // Trigger auto-schedule
      await supabase.functions.invoke('auto-schedule', {
        body: { 
          action: 'scheduleToday',
          targetDate: format(new Date(), 'yyyy-MM-dd')
        }
      });

      const schedulerResult = await schedulerCheck.mutateAsync();
      allResults.push(schedulerResult);
      updateResult('T5: Scheduler Check', { 
        name: 'T5: Scheduler Check', 
        result: schedulerResult.status, 
        details: schedulerResult.details 
      });

      // T6: Language check
      setCurrentTest('Language Check');
      updateResult('T6: Language Check', { name: 'T6: Language Check', result: 'PENDING', details: 'Running...' });
      const languageResult = await languageCheck.mutateAsync();
      allResults.push(languageResult);
      updateResult('T6: Language Check', { 
        name: 'T6: Language Check', 
        result: languageResult.status, 
        details: languageResult.details 
      });

      // Save run results
      await saveDiagnostics.mutateAsync(allResults);
      toast.success('Full test suite completed');

    } catch (error) {
      console.error('Test suite error:', error);
      toast.error('Test suite failed');
    } finally {
      setIsRunning(false);
      setCurrentTest(null);
    }
  };

  const runSingleTest = async (testName: string, testFn: () => Promise<DiagnosticsResult>) => {
    setIsRunning(true);
    setCurrentTest(testName);
    updateResult(testName, { name: testName, result: 'PENDING', details: 'Running...' });

    try {
      const result = await testFn();
      updateResult(testName, { 
        name: testName, 
        result: result.status, 
        details: result.details,
        affectedRecords: result.affectedRecords 
      });
      toast.success(`${testName} completed`);
    } catch (error) {
      updateResult(testName, { name: testName, result: 'FAIL', details: String(error) });
      toast.error(`${testName} failed`);
    } finally {
      setIsRunning(false);
      setCurrentTest(null);
    }
  };

  const createSampleData = async () => {
    setIsRunning(true);
    toast.info('Creating sample data...');

    try {
      // Check if we already have influencers
      const { data: existing } = await supabase.from('influencers').select('id').limit(1);
      
      if (existing && existing.length > 0) {
        toast.warning('Sample data already exists');
        return;
      }

      const sampleInfluencers = [
        { name: 'Ana Fitness', handle: '@anafitness', niche: 'Fitness' as const, tone: 'Energetic', language: 'pt-BR' },
        { name: 'Chef Carlos', handle: '@chefcarlos', niche: 'Food' as const, tone: 'Warm', language: 'pt-BR' },
        { name: 'Mama Julia', handle: '@mamajulia', niche: 'Parenthood' as const, tone: 'Supportive', language: 'pt-BR' },
        { name: 'Style Sarah', handle: '@stylesarah', niche: 'Fashion' as const, tone: 'Trendy', language: 'en-US' },
        { name: 'Life with Leo', handle: '@lifewithleo', niche: 'Lifestyle' as const, tone: 'Authentic', language: 'pt-BR' },
      ];

      for (const influencer of sampleInfluencers) {
        const { data, error } = await supabase
          .from('influencers')
          .insert(influencer)
          .select()
          .single();

        if (error) throw error;

        // Create safety rules
        await supabase.from('safety_rules').insert({
          influencer_id: data.id,
          max_posts_per_day: 1,
          max_replies_per_day: 10,
        });
      }

      // Create settings if not exists
      const { data: settings } = await supabase.from('settings').select('id').limit(1);
      if (!settings || settings.length === 0) {
        await supabase.from('settings').insert({
          platform_language: 'pt-BR',
          default_influencer_language: 'pt-BR',
        });
      }

      toast.success('Sample data created successfully');
    } catch (error) {
      console.error('Error creating sample data:', error);
      toast.error('Failed to create sample data');
    } finally {
      setIsRunning(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'PASS':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'WARN':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case 'FAIL':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-muted-foreground animate-spin border-t-transparent" />;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5" />
            Test Controls
          </CardTitle>
          <CardDescription>
            Run automated tests to validate system functionality
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button onClick={runFullTestSuite} disabled={isRunning}>
              <Play className="h-4 w-4 mr-2" />
              Run Full Test Suite
            </Button>
            <Button 
              variant="outline" 
              onClick={() => runSingleTest('Persona Test', personaCheck.mutateAsync)}
              disabled={isRunning}
            >
              <Brain className="h-4 w-4 mr-2" />
              Run Persona Test
            </Button>
            <Button 
              variant="outline" 
              onClick={() => runSingleTest('Content Test', contentCheck.mutateAsync)}
              disabled={isRunning}
            >
              <Factory className="h-4 w-4 mr-2" />
              Run Content Test
            </Button>
            <Button 
              variant="outline" 
              onClick={() => runSingleTest('Scheduler Test', schedulerCheck.mutateAsync)}
              disabled={isRunning}
            >
              <Calendar className="h-4 w-4 mr-2" />
              Run Scheduler Test
            </Button>
            <Button 
              variant="outline" 
              onClick={() => runSingleTest('Language Test', languageCheck.mutateAsync)}
              disabled={isRunning}
            >
              <Globe className="h-4 w-4 mr-2" />
              Run Language Test
            </Button>
          </div>

          <div className="border-t pt-4 flex flex-wrap gap-2">
            <Button 
              variant="default" 
              onClick={() => dailyRunner.mutateAsync()}
              disabled={isRunning || dailyRunner.isPending}
              className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
            >
              <RotateCw className={`h-4 w-4 mr-2 ${dailyRunner.isPending ? 'animate-spin' : ''}`} />
              {dailyRunner.isPending ? 'Running Daily Runner...' : 'Run Daily Auto-Generator'}
            </Button>
            <Button variant="secondary" onClick={createSampleData} disabled={isRunning}>
              <Database className="h-4 w-4 mr-2" />
              Create Sample Data
            </Button>
          </div>

          {currentTest && (
            <div className="bg-muted p-3 rounded-md text-sm">
              <span className="animate-pulse">Running: {currentTest}...</span>
            </div>
          )}
        </CardContent>
      </Card>

      {testResults.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Test Results</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Test Name</TableHead>
                  <TableHead className="w-[100px]">Result</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {testResults.map((result) => (
                  <TableRow key={result.name}>
                    <TableCell className="font-medium flex items-center gap-2">
                      {getStatusIcon(result.result)}
                      {result.name}
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={result.result === 'PASS' ? 'default' : result.result === 'WARN' ? 'secondary' : 'destructive'}
                        className={result.result === 'PASS' ? 'bg-green-500' : result.result === 'WARN' ? 'bg-yellow-500' : ''}
                      >
                        {result.result}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <pre className="text-xs whitespace-pre-wrap max-h-24 overflow-auto">
                        {result.details}
                      </pre>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
