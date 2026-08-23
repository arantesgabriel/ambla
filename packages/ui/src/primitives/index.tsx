"use client";

import { CircleAlert, CircleCheck, CircleDot, Info, TriangleAlert, X } from "lucide-react";
import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  DialogTrigger,
  FieldError,
  Heading,
  Input,
  Label,
  Link as AriaLink,
  Menu as AriaMenu,
  MenuItem as AriaMenuItem,
  MenuTrigger,
  Modal,
  ModalOverlay,
  Popover as AriaPopover,
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
  Text,
  TextField as AriaTextField,
} from "react-aria-components";
import type {
  ButtonProps as AriaButtonProps,
  LinkProps as AriaLinkProps,
  TextFieldProps as AriaTextFieldProps,
} from "react-aria-components";

import styles from "./primitives.module.css";

function classes(...values: Array<string | undefined | false>): string {
  return values.filter(Boolean).join(" ");
}

export type ButtonVariant = "primary" | "secondary" | "tertiary" | "destructive";

export interface ButtonProps extends Omit<AriaButtonProps, "className"> {
  variant?: ButtonVariant;
  size?: "default" | "large";
  isPending?: boolean;
}

const buttonVariantClass: Record<ButtonVariant, string | undefined> = {
  destructive: styles.destructive,
  primary: styles.primary,
  secondary: styles.secondary,
  tertiary: styles.tertiary,
};

export function Button({
  children,
  isDisabled,
  isPending = false,
  size = "default",
  variant = "primary",
  ...props
}: ButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const pendingAnnouncedId = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (isPending && ref.current?.id) {
      pendingAnnouncedId.current = ref.current.id;
    }
  }, [isPending]);

  // react-aria's pending-button announcement is scheduled on a delay and
  // references this button via aria-labelledby. If the button unmounts first,
  // the message lands as a live-region node with a dangling reference (a
  // serious axe violation). On unmount, remove existing leftovers and watch
  // briefly so a late-arriving announcement is removed the moment it appears.
  useEffect(
    () => () => {
      const id = pendingAnnouncedId.current;
      if (!id || typeof document === "undefined") {
        return;
      }
      // Capture the document: test environments tear the global down while
      // the observer window is still open.
      const doc = document;
      const selector = `[role="log"] [aria-labelledby="${CSS.escape(id)}"]`;
      const sweep = () => {
        for (const node of doc.querySelectorAll(selector)) {
          node.remove();
        }
      };
      sweep();
      const observer = new MutationObserver(sweep);
      observer.observe(doc.body, { childList: true, subtree: true });
      setTimeout(() => {
        observer.disconnect();
        sweep();
      }, 8000);
    },
    [],
  );

  return (
    <AriaButton
      {...props}
      ref={ref}
      aria-busy={isPending || undefined}
      className={classes(
        styles.button,
        buttonVariantClass[variant],
        size === "large" && styles.buttonLg,
      )}
      isPending={isPending}
      {...(isDisabled === undefined ? {} : { isDisabled })}
    >
      {children}
    </AriaButton>
  );
}

export interface IconButtonProps extends Omit<AriaButtonProps, "aria-label" | "className"> {
  "aria-label": string;
}

export function IconButton({ children, ...props }: IconButtonProps) {
  return (
    <AriaButton {...props} className={styles.iconButton}>
      {children}
    </AriaButton>
  );
}

export interface LinkProps extends Omit<AriaLinkProps, "className"> {
  size?: "default" | "large";
  variant?: "inline" | "button";
}

export function Link({ size = "default", variant = "inline", ...props }: LinkProps) {
  return (
    <AriaLink
      {...props}
      className={
        variant === "button"
          ? classes(styles.linkButton, styles.secondary, size === "large" && styles.buttonLg)
          : styles.link
      }
    />
  );
}

export interface FormFieldProps {
  children: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  isRequired?: boolean;
  label: ReactNode;
}

export function FormField({
  children,
  description,
  error,
  htmlFor,
  isRequired = false,
  label,
}: FormFieldProps) {
  const generatedId = useId();
  const descriptionId = description ? `${generatedId}-description` : undefined;
  const errorId = error ? `${generatedId}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(" ");
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        ...(htmlFor === undefined ? {} : { id: htmlFor }),
        ...(isRequired ? { "aria-required": true, required: true } : {}),
        ...(error ? { "aria-invalid": true } : {}),
        ...(describedBy.length === 0 ? {} : { "aria-describedby": describedBy }),
      })
    : children;

  return (
    <div className={styles.formField}>
      <label className={styles.fieldLabel} htmlFor={htmlFor}>
        {label}
        {isRequired ? (
          <span className={styles.requiredIndicator} aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {control}
      {description ? (
        <p className={styles.fieldDescription} id={descriptionId}>
          {description}
        </p>
      ) : null}
      {error ? (
        <p className={styles.fieldError} id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface TextFieldProps extends Omit<AriaTextFieldProps, "children" | "className"> {
  description?: ReactNode;
  errorMessage?: ReactNode;
  label: ReactNode;
  placeholder?: string;
  type?: "email" | "password" | "search" | "tel" | "text" | "url";
}

export function TextField({
  description,
  errorMessage,
  label,
  placeholder,
  type = "text",
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField {...props} className={styles.textField}>
      <Label className={styles.fieldLabel}>{label}</Label>
      <Input
        className={styles.fieldInput}
        type={type}
        {...(placeholder === undefined ? {} : { placeholder })}
      />
      {description ? (
        <Text className={styles.fieldDescription} slot="description">
          {description}
        </Text>
      ) : null}
      <FieldError className={styles.fieldError}>{errorMessage}</FieldError>
    </AriaTextField>
  );
}

interface OverlayProps {
  children: ReactNode;
  closeLabel?: string;
  isDismissable?: boolean;
  title: ReactNode;
  trigger: ReactNode;
}

function OverlayDialog({
  children,
  closeLabel = "Close",
  isDismissable = true,
  title,
  trigger,
  variant,
}: OverlayProps & { variant: "dialog" | "sheet" }) {
  const isSheet = variant === "sheet";

  return (
    <DialogTrigger>
      {trigger}
      <ModalOverlay
        className={classes(styles.modalOverlay, isSheet && styles.sheetOverlay)}
        isDismissable={isDismissable}
      >
        <Modal className={isSheet ? styles.sheet : styles.modal}>
          <AriaDialog className={styles.dialog}>
            <div className={styles.dialogHeader}>
              <Heading className={styles.dialogTitle} slot="title">
                {title}
              </Heading>
              <AriaButton className={styles.closeButton} slot="close" aria-label={closeLabel}>
                <X aria-hidden="true" size={20} strokeWidth={1.8} />
              </AriaButton>
            </div>
            <div className={styles.dialogBody}>{children}</div>
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}

export type DialogProps = OverlayProps;

export function Dialog(props: DialogProps) {
  return <OverlayDialog {...props} variant="dialog" />;
}

export type SheetProps = OverlayProps;

export function Sheet(props: SheetProps) {
  return <OverlayDialog {...props} variant="sheet" />;
}

export interface TabItem {
  content: ReactNode;
  id: string;
  label: ReactNode;
}

export interface TabsProps {
  "aria-label": string;
  defaultSelectedKey?: string;
  items: readonly TabItem[];
  onSelectionChange?: (key: string | number) => void;
  selectedKey?: string;
}

export function Tabs({
  "aria-label": ariaLabel,
  defaultSelectedKey,
  items,
  onSelectionChange,
  selectedKey,
}: TabsProps) {
  return (
    <AriaTabs
      className={styles.tabs}
      onSelectionChange={(key) => onSelectionChange?.(key)}
      {...(defaultSelectedKey === undefined ? {} : { defaultSelectedKey })}
      {...(selectedKey === undefined ? {} : { selectedKey })}
    >
      <TabList aria-label={ariaLabel} className={styles.tabList}>
        {items.map((item) => (
          <Tab className={styles.tab} id={item.id} key={item.id}>
            {item.label}
          </Tab>
        ))}
      </TabList>
      {items.map((item) => (
        <TabPanel className={styles.tabPanel} id={item.id} key={item.id}>
          {item.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}

export interface MenuItem {
  id: string;
  isDisabled?: boolean;
  label: ReactNode;
}

export interface MenuProps {
  "aria-label": string;
  items: readonly MenuItem[];
  onAction: (key: string | number) => void;
  trigger: ReactNode;
}

export function Menu({ "aria-label": ariaLabel, items, onAction, trigger }: MenuProps) {
  return (
    <MenuTrigger>
      {trigger}
      <AriaPopover className={styles.popover} placement="bottom end">
        <AriaMenu className={styles.menu} aria-label={ariaLabel} onAction={onAction}>
          {items.map((item) => (
            <AriaMenuItem
              className={styles.menuItem}
              id={item.id}
              key={item.id}
              textValue={typeof item.label === "string" ? item.label : item.id}
              {...(item.isDisabled === undefined ? {} : { isDisabled: item.isDisabled })}
            >
              {item.label}
            </AriaMenuItem>
          ))}
        </AriaMenu>
      </AriaPopover>
    </MenuTrigger>
  );
}

export interface PopoverProps {
  children: ReactNode;
  title: ReactNode;
  trigger: ReactNode;
}

export function Popover({ children, title, trigger }: PopoverProps) {
  return (
    <DialogTrigger>
      {trigger}
      <AriaPopover className={styles.popover} placement="bottom start">
        <AriaDialog className={styles.popoverDialog}>
          <Heading className={styles.popoverTitle} slot="title">
            {title}
          </Heading>
          {children}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}

export type StatusTone = "neutral" | "brand" | "success" | "warning" | "danger" | "info";

export interface StatusLabelProps {
  children?: ReactNode;
  tone?: StatusTone;
}

const statusStyles: Record<StatusTone, string | undefined> = {
  brand: styles.brandStatus,
  danger: styles.dangerStatus,
  info: styles.infoStatus,
  neutral: styles.neutralStatus,
  success: styles.successStatus,
  warning: styles.warningStatus,
};

const statusIcons: Record<StatusTone, LucideIcon> = {
  brand: CircleDot,
  danger: CircleAlert,
  info: Info,
  neutral: CircleDot,
  success: CircleCheck,
  warning: TriangleAlert,
};

export function StatusLabel({ children, tone = "neutral" }: StatusLabelProps) {
  const StatusIcon = statusIcons[tone];

  return (
    <span className={classes(styles.statusLabel, statusStyles[tone])}>
      <StatusIcon aria-hidden="true" className={styles.statusIcon} size={16} strokeWidth={1.9} />
      <span>{children}</span>
    </span>
  );
}
