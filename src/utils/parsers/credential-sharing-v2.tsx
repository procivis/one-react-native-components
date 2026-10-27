import {
  Claim,
  ClaimValue,
  CoreConfig,
  CredentialDetail,
  CredentialQueryFailureHint,
  CredentialType,
  PresentationDefinitionV2Claim,
  PresentationDefinitionV2ClaimValue,
  PresentationDefinitionV2Credential,
} from '@procivis/react-native-one-core';
import React from 'react';

import {
  CredentialAttribute,
  CredentialCardNotice,
  CredentialCardProps,
  CredentialHeaderProps,
  CredentialNoticeWarningIcon,
  CredentialWarningIcon,
  PurposeInfoIcon,
  Selector,
  SelectorStatus,
} from '../../ui-components';
import { concatTestID } from '../testID';
import {
  CredentialDetailsCardPropsWithoutWidth,
  detailsCardAttributeFromClaim,
  getCredentialCardPropsFromCredential,
  supportsSelectiveDisclosure,
} from '.';
import {
  AttributesLabels,
  CardLabels,
  credentialDetailFromPresentationV2Credential,
} from './credential';

export type ShareCredentialCardLabels = CardLabels & {
  disclosurePolicyViolation: string;
  missingAttribute: string;
  missingCredential: string;
  multipleCredentials: string;
  selectiveDisclosure: string;
};

export const validityCheckedCardFromCredential = (
  credential: CredentialDetail | PresentationDefinitionV2Credential,
  expanded: boolean,
  selectiveDisclosureSupported: boolean | undefined,
  multipleCredentialsAvailable: boolean,
  config: CoreConfig,
  notice: CredentialCardNotice | undefined,
  testID: string,
  labels: ShareCredentialCardLabels,
  language: string | undefined,
): Omit<
  CredentialCardProps,
  'onHeaderPress' | 'style' | 'testID' | 'width'
> => {
  let credentialHeaderDetail:
    | Pick<
        CredentialHeaderProps,
        | 'credentialDetailPrimary'
        | 'credentialDetailSecondary'
        | 'credentialDetailErrorColor'
        | 'credentialDetailTestID'
        | 'statusIcon'
      >
    | undefined;
  if (selectiveDisclosureSupported === false) {
    credentialHeaderDetail = {
      credentialDetailPrimary: labels.selectiveDisclosure,
      credentialDetailTestID: concatTestID(
        testID,
        'header.nonSelectiveDisclosure',
      ),
      statusIcon: CredentialWarningIcon,
    };
  } else if ('embeddedDisclosurePolicyViolation' in credential) {
    credentialHeaderDetail = {
      credentialDetailPrimary: labels.disclosurePolicyViolation,
      credentialDetailTestID: concatTestID(
        testID,
        'header.dislosurePolicyViolation',
      ),
      statusIcon: CredentialWarningIcon,
    };
  } else if (!expanded && multipleCredentialsAvailable) {
    credentialHeaderDetail = {
      credentialDetailPrimary: labels.multipleCredentials,
      credentialDetailTestID: concatTestID(testID, 'header.multiple'),
      statusIcon: CredentialWarningIcon,
    };
  }

  const card = getCredentialCardPropsFromCredential(
    credentialDetailFromPresentationV2Credential(credential),
    credential.claims,
    config,
    notice,
    testID,
    labels,
    language,
  );
  return {
    ...card,
    header: {
      ...card.header,
      ...credentialHeaderDetail,
    },
  };
};

const v2ClaimValueToClaimValue = (
  value: PresentationDefinitionV2ClaimValue,
): ClaimValue => {
  if (value.type_ !== 'NESTED') {
    return value;
  }
  return {
    type_: 'NESTED',
    value: value.value.map((c) => v2PresentationClaimToClaim(c)),
  };
};

const v2PresentationClaimToClaim = (
  claim: PresentationDefinitionV2Claim,
): Claim => {
  return {
    path: claim.path,
    schema: claim.schema,
    value: v2ClaimValueToClaimValue(claim.value),
  };
};

const getAttributeSelectorStatus = (
  claim: PresentationDefinitionV2Claim,
  selected: boolean,
  force: boolean,
): SelectorStatus | undefined => {
  if (claim.required && selected) {
    return SelectorStatus.Required;
  }
  if (force) {
    return SelectorStatus.Required;
  }
  if (claim.userSelection) {
    if (selected) {
      return SelectorStatus.SelectedCheckmark;
    } else {
      return SelectorStatus.Empty;
    }
  }
};

export const shareCredentialCardAttributeFromV2Claim = (
  claim: PresentationDefinitionV2Claim,
  selection: string[] | undefined,
  parentShared: boolean,
  parentUserSelected: boolean,
  config: CoreConfig,
  testID: string,
  labels: AttributesLabels,
  language: string | undefined,
  nested?: boolean,
  listValue?: boolean,
): CredentialAttribute => {
  const attributeShared =
    Boolean(selection?.some((path) => path.startsWith(claim.path))) ||
    (parentShared && claim.required);
  const userSelected =
    parentUserSelected || Boolean(selection?.includes(claim.path));
  const selected = !claim.required && attributeShared;
  const status = selection
    ? getAttributeSelectorStatus(
        claim,
        attributeShared,
        parentUserSelected || (attributeShared && !userSelected),
      )
    : undefined;
  const attribute = detailsCardAttributeFromClaim(
    v2PresentationClaimToClaim(claim),
    config,
    testID,
    labels,
    language,
  );
  const disabledStatus = [
    SelectorStatus.Disabled,
    SelectorStatus.Rejected,
    SelectorStatus.Required,
  ];
  const disabled =
    attribute.disabled || !status || disabledStatus.includes(status);
  const credentialAttribute: CredentialAttribute = {
    ...attribute,
    disabled,
    id: claim.path,
    listValue,
    nested,
    path: claim.path,
    requireUserConsent: claim.requireBiometricDataUserConsent,
    rightAccessory: status && <Selector status={status} />,
    selected,
    testID,
  };
  if (claim.value.type_ === 'NESTED') {
    if (claim.schema.array) {
      return {
        ...credentialAttribute,
        attributes: undefined,
        image: undefined,
        value: undefined,
        values: claim.value.value.map((v) =>
          shareCredentialCardAttributeFromV2Claim(
            v,
            selection,
            attributeShared,
            userSelected,
            config,
            testID,
            labels,
            language,
            true,
            false,
          ),
        ),
      };
    } else if (claim.schema.datatype === 'OBJECT') {
      return {
        ...credentialAttribute,
        attributes: claim.value.value.map((v) =>
          shareCredentialCardAttributeFromV2Claim(
            v,
            selection,
            attributeShared,
            userSelected,
            config,
            testID,
            labels,
            language,
            true,
          ),
        ),
        image: undefined,
        value: undefined,
        valueErrorColor: undefined,
        values: undefined,
      };
    }
  }
  return credentialAttribute;
};

export const missingCredentialCardFromFailureHint = (
  failureHint: CredentialQueryFailureHint | undefined,
  notice: CredentialCardNotice | undefined,
  testID: string,
  labels: ShareCredentialCardLabels,
): Omit<CredentialCardProps, 'onHeaderPress' | 'style' | 'width'> => {
  return {
    cardImage: undefined,
    color: undefined,
    header: {
      credentialDetailErrorColor: true,
      credentialDetailPrimary: labels.missingCredential,
      credentialDetailTestID: concatTestID(testID, 'header.missing'),
      credentialName: failureHint?.credentialSchema?.name ?? '',
      statusIcon: CredentialWarningIcon,
    },
    testID,
    ...notice,
  };
};

export const shareCredentialCardFromV2PresentationCredential = (
  credential: PresentationDefinitionV2Credential | undefined,
  failureHint: CredentialQueryFailureHint | undefined,
  expanded: boolean,
  multipleCredentialsAvailable: boolean,
  purpose: string | undefined,
  selectedFields: string[] | undefined,
  config: CoreConfig,
  testID: string,
  labels: ShareCredentialCardLabels,
  language: string | undefined,
): CredentialDetailsCardPropsWithoutWidth => {
  const selectiveDisclosureSupported = supportsSelectiveDisclosure(
    credential
      ? {
          ...credential,
          issuer: credential.issuer?.id,
          schema: {
            ...credential.schema,
            formats: [
              {
                ecosystemSchemaId: credential.schema.schemaId,
                format: credential.schema.format,
              },
            ],
            walletAttestation: {
              keyStorageSecurityLevel: credential.schema.keyStorageSecurity,
              requireInstanceAttestation:
                credential.schema.requiresWalletInstanceAttestation,
              monitorCredentialLifetime: false,
            },
          },
          type: CredentialType.SINGLE,
        }
      : undefined,
    config,
  );
  const notice: CredentialCardNotice | undefined = purpose
    ? {
        noticeIcon: PurposeInfoIcon,
        text: purpose,
      }
    : undefined;
  const cardTestId = concatTestID(testID, 'card');
  const card = credential
    ? validityCheckedCardFromCredential(
        credential,
        expanded,
        selectiveDisclosureSupported,
        multipleCredentialsAvailable,
        config,
        notice,
        cardTestId,
        labels,
        language,
      )
    : missingCredentialCardFromFailureHint(
        failureHint,
        notice,
        cardTestId,
        labels,
      );

  return {
    attributes:
      credential?.claims.map((v) =>
        shareCredentialCardAttributeFromV2Claim(
          v,
          selectedFields ?? [],
          true,
          false,
          config,
          testID,
          labels,
          language,
        ),
      ) ?? [],
    card,
  };
};

export const selectCredentialCardFromV2Credential = (
  credential: PresentationDefinitionV2Credential,
  selected: boolean,
  multiple: boolean,
  config: CoreConfig,
  testID: string,
  labels: ShareCredentialCardLabels,
  language: string | undefined,
): CredentialDetailsCardPropsWithoutWidth => {
  const selectiveDisclosureSupported = supportsSelectiveDisclosure(
    credential
      ? {
          ...credential,
          issuer: credential.issuer?.id,
          schema: {
            ...credential.schema,
            formats: [
              {
                ecosystemSchemaId: credential.schema.schemaId,
                format: credential.schema.format,
              },
            ],
            walletAttestation: {
              keyStorageSecurityLevel: credential.schema.keyStorageSecurity,
              requireInstanceAttestation:
                credential.schema.requiresWalletInstanceAttestation,
              monitorCredentialLifetime: false,
            },
          },
          type: CredentialType.SINGLE,
        }
      : undefined,
    config,
  );
  const selectedStatus = multiple
    ? SelectorStatus.SelectedCheckmark
    : SelectorStatus.SelectedRadio;
  const rightAccessory = (
    <Selector status={selected ? selectedStatus : SelectorStatus.Empty} />
  );
  const notice: CredentialCardNotice | undefined =
    selectiveDisclosureSupported === false
      ? {
          noticeIcon: CredentialNoticeWarningIcon,
          text: labels.selectiveDisclosure,
        }
      : undefined;
  const { header, ...cardProps } = getCredentialCardPropsFromCredential(
    {
      ...credential,
      claims: credential.claims.map(v2PresentationClaimToClaim),
      schema: {
        ...credential.schema,
        formats: [
          {
            ecosystemSchemaId: credential.schema.schemaId,
            format: credential.schema.format,
          },
        ],
        walletAttestation: {
          keyStorageSecurityLevel: credential.schema.keyStorageSecurity,
          requireInstanceAttestation:
            credential.schema.requiresWalletInstanceAttestation,
          monitorCredentialLifetime: false,
        },
      },
      type: CredentialType.SINGLE,
    },
    credential.claims.map(v2PresentationClaimToClaim),
    config,
    notice,
    testID,
    labels,
    language,
  );
  const card = {
    header: {
      ...header,
      accessory: rightAccessory,
    },
    ...cardProps,
  };
  return {
    attributes:
      credential?.claims.map((v) =>
        shareCredentialCardAttributeFromV2Claim(
          v,
          undefined,
          false,
          false,
          config,
          testID,
          labels,
          language,
        ),
      ) ?? [],
    card,
  };
};

export const getV2CredentialClaimAllSubpaths = (
  claim: PresentationDefinitionV2Claim,
): string[] => {
  if (claim.value.type_ !== 'NESTED') {
    return [claim.path];
  }
  return [
    claim.path,
    ...claim.value.value.flatMap(getV2CredentialClaimAllSubpaths),
  ];
};

export const getV2CredentialAvailablePaths = (
  credential: PresentationDefinitionV2Credential,
): string[] => {
  return credential.claims.flatMap(getV2CredentialClaimAllSubpaths);
};
