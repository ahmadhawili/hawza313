/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AccountsView } from './components/AccountsView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { AppShell } from './components/AppShell';
import { AssignmentsView } from './components/AssignmentsView';
import { AttendanceView } from './components/AttendanceView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GradesView } from './components/GradesView';
import { LeavesView } from './components/LeavesView';
import { LevelsView } from './components/LevelsView';
import { LoginScreen } from './components/LoginScreen';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { SubjectsView } from './components/SubjectsView';
import { HawzaProvider, isTabAllowedForUser, useHawza } from './context/HawzaContext';

const MainRouter: React.FC = () => {
  const { currentUser, currentPermissions, activeTab } = useHawza();

  if (!currentUser || !currentPermissions) {
    return <LoginScreen />;
  }

  const safeTab = isTabAllowedForUser(activeTab, currentUser, currentPermissions)
    ? activeTab
    : 'overview';

  const renderContent = () => {
    switch (safeTab) {
      case 'overview':
        return <OverviewView />;
      case 'levels':
        return <LevelsView />;
      case 'subjects':
        return <SubjectsView />;
      case 'accounts':
        return <AccountsView />;
      case 'schedule':
        return <ScheduleView />;
      case 'grades':
        return <GradesView />;
      case 'attendance':
        return <AttendanceView />;
      case 'assignments':
        return <AssignmentsView />;
      case 'announcements':
        return <AnnouncementsView />;
      case 'leaves':
        return <LeavesView />;
      case 'reports':
        return <ReportsView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <OverviewView />;
    }
  };

  return <AppShell>{renderContent()}</AppShell>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <HawzaProvider>
        <MainRouter />
      </HawzaProvider>
    </ErrorBoundary>
  );
}
