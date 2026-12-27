// components/dashboard/dashboard-content.tsx


interface DashboardContentProps {
  session: {
    level: number;
    role: { name: string; color: string };
    effectivePermissions: Set<string> | string[];
  };
}

export async function DashboardContent({ session }: DashboardContentProps) {
  const { level } = session;

  return (
    <div className="space-y-6 text-cyan-400">
      {/* En-tête */}
      <div className="flex items-center justify-between">
        <div>
          <p className="mt-1 text-cyan-400 text-muted-foreground">
            
            <span className="block">Niveau d&apos;accès :{" "}</span>
            <span
              className="block font-semibold"
              style={{ "--role-color": session.role.color } as React.CSSProperties}
            >
              {session.role.name}
            </span>
            <span
              className="block font-mono text-sm text-cyan-500"
            >
               (Level {level})
            </span>
          </p>
        </div>
       
      </div>

    </div>
  );
}
