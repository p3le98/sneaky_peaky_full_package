export class PermissionManager {
  private requiredPermissions: string[];
  private requestedPermissions: string[];

  constructor(requiredPermissions: string[] = [], requestedPermissions: string[] = []) {
    this.requiredPermissions = requiredPermissions;
    this.requestedPermissions = requestedPermissions;
  }

  setRequiredPermissions(permissions: string[]): void {
    this.requiredPermissions = permissions;
  }

  setRequestedPermissions(permissions: string[]): void {
    this.requestedPermissions = permissions;
  }

  getExcessivePermissions(): string[] {
    return this.requestedPermissions.filter(
      perm => !this.requiredPermissions.includes(perm)
    );
  }

  followsLeastPrivilege(): boolean {
    return this.getExcessivePermissions().length === 0;
  }

  getRecommendations(): string[] {
    const excessive = this.getExcessivePermissions();
    return excessive.length > 0 
      ? ['Remove unnecessary permissions'] 
      : [];
  }
} 