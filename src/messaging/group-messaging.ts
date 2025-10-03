import { v4 as uuidv4 } from 'uuid';
import { Message, Conversation, MessageDeliveryStatus, MessageSendResult } from './message-types';
import { MessageFactory } from './message-factory';
import { MessageService } from './message-service';
import { ChannelManager } from './channel-manager';
import { SecurityLevel, MessagePriority } from '../routing/smart-routing-manager';
import { EncryptionService } from '../crypto/encryption-service';

/**
 * Group specific options
 */
export interface GroupOptions {
  name?: string;
  securityLevel?: SecurityLevel;
  metadata?: Record<string, any>;
  adminIds?: string[];
}

/**
 * Group member information
 */
export interface GroupMember {
  id: string;
  addedBy: string;
  addedAt: number;
  role: 'admin' | 'member';
  active: boolean;
  metadata?: Record<string, any>;
}

/**
 * Group message targeting options
 */
export enum GroupMessageTarget {
  ALL_MEMBERS = 'all',
  ADMINS_ONLY = 'admins',
  CUSTOM = 'custom'
}

/**
 * Manages secure group messaging
 */
export class GroupMessaging {
  private groups: Map<string, Conversation> = new Map();
  private groupMembers: Map<string, Map<string, GroupMember>> = new Map();
  
  constructor(
    private messageFactory: MessageFactory,
    private messageService: MessageService,
    private channelManager: ChannelManager,
    private encryptionService: EncryptionService
  ) {}
  
  /**
   * Creates a new secure group
   * @param creatorId The ID of the group creator
   * @param initialMembers Initial group members (optional)
   * @param options Group options
   * @returns The created group conversation
   */
  async createGroup(
    creatorId: string,
    initialMembers: string[] = [],
    options: GroupOptions = {}
  ): Promise<Conversation> {
    const groupId = uuidv4();
    const now = Date.now();
    
    // Create base conversation
    const group: Conversation = {
      id: groupId,
      participants: [creatorId, ...initialMembers],
      created: now,
      lastActivity: now,
      name: options.name || `Group ${groupId.substring(0, 8)}`,
      isGroup: true,
      metadata: {
        ...(options.metadata || {}),
        creatorId,
        securityLevel: options.securityLevel || SecurityLevel.STANDARD
      }
    };
    
    // Store group
    this.groups.set(groupId, group);
    
    // Initialize members map
    this.groupMembers.set(groupId, new Map());
    
    // Add creator as admin
    this.addGroupMember(
      groupId,
      creatorId,
      creatorId,
      'admin'
    );
    
    // Add initial members
    for (const memberId of initialMembers) {
      this.addGroupMember(
        groupId,
        memberId,
        creatorId,
        options.adminIds?.includes(memberId) ? 'admin' : 'member'
      );
    }
    
    // Create secure channel for the group
    await this.channelManager.createChannel(
      [creatorId, ...initialMembers],
      group,
      {
        securityLevel: options.securityLevel || SecurityLevel.STANDARD
      }
    );
    
    return group;
  }
  
  /**
   * Sends a message to a group
   * @param senderId The sender's ID
   * @param groupId The group ID
   * @param content The message content
   * @param options Message options
   * @returns Send results for each recipient
   */
  async sendToGroup(
    senderId: string,
    groupId: string,
    content: string,
    options: {
      priority?: MessagePriority;
      securityLevel?: SecurityLevel;
      target?: GroupMessageTarget;
      targetMembers?: string[];
    } = {}
  ): Promise<Record<string, MessageSendResult>> {
    // Verify group exists
    const group = this.groups.get(groupId);
    if (!group) {
      throw new Error(`Group not found: ${groupId}`);
    }
    
    // Verify sender is a member
    const members = this.groupMembers.get(groupId);
    if (!members || !members.has(senderId) || !members.get(senderId)!.active) {
      throw new Error('Sender is not an active member of this group');
    }
    
    // Determine message recipients based on target
    let recipients: string[] = [];
    
    switch (options.target) {
      case GroupMessageTarget.ADMINS_ONLY:
        recipients = this.getGroupAdmins(groupId);
        break;
      case GroupMessageTarget.CUSTOM:
        if (!options.targetMembers || options.targetMembers.length === 0) {
          throw new Error('Target members must be specified for custom targeting');
        }
        recipients = options.targetMembers.filter(id => members.has(id) && members.get(id)!.active);
        break;
      case GroupMessageTarget.ALL_MEMBERS:
      default:
        recipients = Array.from(members.entries())
          .filter(([_, member]) => member.active)
          .map(([id, _]) => id);
        break;
    }
    
    // Filter out sender from recipients
    recipients = recipients.filter(id => id !== senderId);
    
    if (recipients.length === 0) {
      return {};
    }
    
    // Create group message
    const message = this.messageFactory.createGroupMessage(
      content, 
      senderId,
      groupId,
      {
        priority: options.priority,
        securityLevel: options.securityLevel || group.metadata?.securityLevel || SecurityLevel.STANDARD,
        metadata: {
          isGroupMessage: true,
          groupName: group.name
        }
      }
    );
    
    // Send to all recipients
    const results: Record<string, MessageSendResult> = {};
    
    for (const recipientId of recipients) {
      // Adapt message for this recipient
      const recipientMessage: Message = {
        ...message,
        recipient: recipientId
      };
      
      try {
        results[recipientId] = await this.messageService.sendMessage(
          recipientId,
          content,
          {
            priority: options.priority,
            securityLevel: options.securityLevel || group.metadata?.securityLevel,
            metadata: {
              conversationId: groupId,
              isGroupMessage: true,
              senderId,
              groupName: group.name
            }
          }
        );
      } catch (error) {
        results[recipientId] = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error sending to recipient'
        };
      }
    }
    
    // Update group last activity
    group.lastActivity = Date.now();
    this.groups.set(groupId, group);
    
    return results;
  }
  
  /**
   * Adds a member to a group
   * @param groupId The group ID
   * @param memberId The member to add
   * @param addedBy Who added the member
   * @param role The member's role
   * @returns True if member was added successfully
   */
  addGroupMember(
    groupId: string,
    memberId: string,
    addedBy: string,
    role: 'admin' | 'member' = 'member'
  ): boolean {
    // Verify group exists
    const group = this.groups.get(groupId);
    if (!group) {
      return false;
    }
    
    // Get members map
    const members = this.groupMembers.get(groupId);
    if (!members) {
      return false;
    }
    
    // Check if member already exists
    if (members.has(memberId)) {
      const existingMember = members.get(memberId)!;
      if (existingMember.active) {
        return true; // Already an active member
      }
      
      // Reactivate member
      existingMember.active = true;
      existingMember.addedBy = addedBy;
      existingMember.addedAt = Date.now();
      members.set(memberId, existingMember);
    } else {
      // Create new member
      const member: GroupMember = {
        id: memberId,
        addedBy,
        addedAt: Date.now(),
        role,
        active: true
      };
      
      members.set(memberId, member);
    }
    
    // Update participant list if needed
    if (!group.participants.includes(memberId)) {
      group.participants.push(memberId);
      this.groups.set(groupId, group);
    }
    
    return true;
  }
  
  /**
   * Removes a member from a group
   * @param groupId The group ID
   * @param memberId The member to remove
   * @param removedBy Who removed the member
   * @returns True if member was removed successfully
   */
  removeGroupMember(
    groupId: string,
    memberId: string,
    removedBy: string
  ): boolean {
    // Verify group exists
    const group = this.groups.get(groupId);
    if (!group) {
      return false;
    }
    
    // Get members map
    const members = this.groupMembers.get(groupId);
    if (!members || !members.has(memberId)) {
      return false;
    }
    
    // Check if remover is an admin
    const remover = members.get(removedBy);
    if (!remover || remover.role !== 'admin') {
      // Only admins can remove members
      return false;
    }
    
    // Check if trying to remove the only admin
    if (members.get(memberId)?.role === 'admin') {
      const admins = this.getGroupAdmins(groupId);
      if (admins.length === 1 && admins[0] === memberId) {
        // Can't remove the last admin
        return false;
      }
    }
    
    // Mark member as inactive (soft delete)
    const member = members.get(memberId)!;
    member.active = false;
    members.set(memberId, member);
    
    return true;
  }
  
  /**
   * Updates a member's role
   * @param groupId The group ID
   * @param memberId The member to update
   * @param newRole The new role
   * @param updatedBy Who updated the role
   * @returns True if role was updated successfully
   */
  updateMemberRole(
    groupId: string,
    memberId: string,
    newRole: 'admin' | 'member',
    updatedBy: string
  ): boolean {
    // Verify group exists
    const group = this.groups.get(groupId);
    if (!group) {
      return false;
    }
    
    // Get members map
    const members = this.groupMembers.get(groupId);
    if (!members || !members.has(memberId) || !members.has(updatedBy)) {
      return false;
    }
    
    // Check if updater is an admin
    const updater = members.get(updatedBy);
    if (!updater || updater.role !== 'admin') {
      // Only admins can update roles
      return false;
    }
    
    // Update member's role
    const member = members.get(memberId)!;
    member.role = newRole;
    members.set(memberId, member);
    
    return true;
  }
  
  /**
   * Gets all members of a group
   * @param groupId The group ID
   * @returns Array of group members
   */
  getGroupMembers(groupId: string): GroupMember[] {
    const members = this.groupMembers.get(groupId);
    if (!members) {
      return [];
    }
    
    return Array.from(members.values());
  }
  
  /**
   * Gets active members of a group
   * @param groupId The group ID
   * @returns Array of active group members
   */
  getActiveMembers(groupId: string): GroupMember[] {
    return this.getGroupMembers(groupId).filter(member => member.active);
  }
  
  /**
   * Gets admin members of a group
   * @param groupId The group ID
   * @returns Array of admin IDs
   */
  getGroupAdmins(groupId: string): string[] {
    const members = this.groupMembers.get(groupId);
    if (!members) {
      return [];
    }
    
    return Array.from(members.entries())
      .filter(([_, member]) => member.role === 'admin' && member.active)
      .map(([id, _]) => id);
  }
  
  /**
   * Gets a group by ID
   * @param groupId The group ID
   * @returns The group or undefined if not found
   */
  getGroup(groupId: string): Conversation | undefined {
    return this.groups.get(groupId);
  }
  
  /**
   * Gets all groups a user is a member of
   * @param userId The user ID
   * @returns Array of groups
   */
  getUserGroups(userId: string): Conversation[] {
    const userGroups: Conversation[] = [];
    
    for (const [groupId, group] of this.groups.entries()) {
      const members = this.groupMembers.get(groupId);
      if (members && members.has(userId) && members.get(userId)!.active) {
        userGroups.push(group);
      }
    }
    
    return userGroups;
  }
} 