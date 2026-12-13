import React, { useMemo, useRef, useState, useEffect, useImperativeHandle, useCallback, forwardRef } from "react";
import type { ToolboxTextSelectionType } from "@advanced-toolbox/types";
import { i18nManager } from "../../../common/i18nManager";
import { classes } from "../../../common/utils";
import { isFunction, isUndefined } from "../../../core/utils";
import KeyboardNavigation from "../keyboard-navigation/keyboard-navigation";
import KeyboardNavigationHint from "../keyboard-navigation-hint/keyboard-navigation-hint";
import useStopPropagation from "../../hooks/use-stop-propagation";
import { Div, Span, elementFactory, useI18nContext, useStorageContext } from "../../index";
import { useDraggable, useUpdatePositionOnModeChange, BaseCardContextProvider } from "./hooks";
import type { CardMode, CardTriggerType } from "../../../ts-types/common";
import { TrackerAdapter } from "../../../common/trackerAdapter";
import { type ToolboxTriggerType } from "../toolbox-content/toolbox-content";
import type { CardType, CardBaseRef } from "./types";
import { DragHandle } from "./drag-handle";

export type { CardType, CardBaseRef } from "./types";

export interface OnModeChangeArgs {
	mode: CardMode;
	textHighlightType?: ToolboxTextSelectionType;
	triggerType?: CardTriggerType;
	toolboxTriggerType?: ToolboxTriggerType;
	requiresPositionUpdate?: boolean;
}

export interface Props {
	cardId: string;
	root: HTMLElement;
	mode: CardMode | undefined;
	type: CardType;
	triggerType: CardTriggerType;
	isPremium: boolean;
	disablePremiumTeaser: boolean;
	className?: string;
	keyboardNavigationEnabled: boolean;
	keyboardEventTarget: Document;
	backdropRoot: HTMLElement;
	canChangeMode: boolean;
	canSeeToolbox: boolean;
	onModeChange?: (args: OnModeChangeArgs) => void;
	onClose: () => void;
	onPremiumClick?: (subject: "logo" | "badge") => void;
	onDetachCard: () => void;
	updatePosition?: (container: HTMLElement | null, keepCurrentPosition?: boolean) => void;
	getPositionMode: () => "below" | "above" | null;
	moveIntoViewport: (container: HTMLElement | null) => void;
	onForceCardOpenChange?: (toggle: boolean) => void;
	onSentenceHighlightChange?: (toggle: boolean) => void;
}

type HeaderProps = Pick<
	Props,
	| "canChangeMode"
	| "canSeeToolbox"
	| "cardId"
	| "disablePremiumTeaser"
	| "isPremium"
	| "mode"
	| "onClose"
	| "onModeChange"
	| "onPremiumClick"
>;

type SelectorProps = Pick<Props, "mode" | "canSeeToolbox" | "onModeChange">;

const LtCompCardBase = elementFactory("comp-card-base");

const Selector: React.FC<SelectorProps> = ({ mode, canSeeToolbox, onModeChange }) => {
	const { hasRephrasingEnabled } = useStorageContext();
	const [menuVisible, setMenuVisible] = useState(false);
	const { current: i18n } = useRef<Record<"paraphraser" | "checker" | "toolbox", string>>({
		paraphraser: i18nManager.getMessage("cardSelectorLabelParaphraser"),
		checker: i18nManager.getMessage("cardSelectorLabelChecker"),
		toolbox: i18nManager.getMessage("cardSelectorLabelAITools"),
	});
	const caption = useMemo(() => {
		switch (mode) {
			case "correct":
				return i18n.checker;
			case "paraphrase":
				return i18n.paraphraser;
			case "toolbox":
				return i18n.toolbox;
			default:
				throw new Error(`Unexpected mode "${mode}"`);
		}
	}, [mode]);
	const toggleMenu = useStopPropagation(() => setMenuVisible(menuVisible ? false : true));
	const selectParaphrase = useStopPropagation(() => {
		setMenuVisible(false);
		onModeChange?.({ mode: "paraphrase" });
	});
	const selectCorrect = useStopPropagation(() => {
		setMenuVisible(false);
		onModeChange?.({ mode: "correct" });
	});
	const selectToolbox = useStopPropagation(() => {
		setMenuVisible(false);
		onModeChange?.({ mode: "toolbox" });
	});
	const handleBackdropClick = useStopPropagation(() => {
		setMenuVisible(false);
	});
	type SelectorItem = {
		name: CardMode;
		caption: string;
		handleClick: (e: Event) => void;
	};
	const items = useMemo<SelectorItem[]>(() => {
		const items: SelectorItem[] = [
			{
				name: "correct",
				caption: i18n.checker,
				handleClick: selectCorrect,
			},
		];

		if (canSeeToolbox) {
			items.push({
				name: "toolbox",
				caption: i18n.toolbox,
				handleClick: selectToolbox,
			});
		} else {
			items.push({
				name: "paraphrase",
				caption: i18n.paraphraser,
				handleClick: selectParaphrase,
			});
		}

		return items.sort(({ name }) => (name === mode ? -1 : 1));
	}, [mode, canSeeToolbox, selectParaphrase, selectCorrect, selectToolbox]);

	return (
		<>
			<Div className="lt-comp-card-base__selector">
				<Div
					className={classes(
						"lt-comp-card-base__selector__label",
						menuVisible && "lt-comp-card-base__selector__label--active",
						!hasRephrasingEnabled() && "lt-comp-card-base__selector__label--disabled"
					)}
					onClick={hasRephrasingEnabled() ? toggleMenu : undefined}
				>
					{caption}
				</Div>
				{menuVisible && (
					<Div className="lt-comp-card-base__selector__menu">
						{items.map(({ name, caption, handleClick }) => (
							<Div
								key={name}
								className={classes(
									"lt-comp-card-base__selector__menu-item",
									"lt-comp-card-base__selector__menu-item--" + name,
									mode === name && "lt-comp-card-base__selector__menu-item--current"
								)}
								onClick={handleClick}
							>
								{caption}
							</Div>
						))}
					</Div>
				)}
			</Div>
			{menuVisible && <Div className="lt-comp-card-base__selector-backdrop" onClick={handleBackdropClick} />}
		</>
	);
};

const Header: React.FC<HeaderProps> = ({
	canChangeMode,
	canSeeToolbox,
	cardId,
	disablePremiumTeaser,
	isPremium,
	mode,
	onClose,
	onModeChange,
	onPremiumClick,
}) => {
	const getMessage = useI18nContext();
	const { current: i18n } = useRef<Record<"close", string>>({
		close: getMessage("close"),
	});
	const handleModeChange = useMemo(
		() => (isFunction(onModeChange) ? (args: OnModeChangeArgs) => onModeChange?.(args) : undefined),
		[onModeChange]
	);
	const showModeSelector = useMemo(
		() => canChangeMode && isFunction(handleModeChange),
		[canChangeMode, handleModeChange]
	);
	const shouldUpsell = isPremium === false && disablePremiumTeaser !== true;
	const handleClose = useStopPropagation(() => {
		onClose();
		TrackerAdapter.trackToolboxEvent(cardId, { name: "toolbox:closeCross", data: "" });
	});
	const handleLogoClick = useStopPropagation(() => {
		onPremiumClick?.("logo");
	});
	const handleBadgeClick = useStopPropagation(() => {
		onPremiumClick?.("badge");
	});

	if (mode === "toolbox") {
		return null;
	}

	return (
		<Div className="lt-comp-card-base__header">
			<Div className="lt-comp-card-base__header__left">
				<Div
					className={classes("lt-comp-card-base__logo", shouldUpsell && "lt-comp-card-base__logo--clickable")}
					onClick={shouldUpsell ? handleLogoClick : undefined}
				/>
				{showModeSelector ? (
					<Selector mode={mode} canSeeToolbox={canSeeToolbox} onModeChange={handleModeChange} />
				) : (
					<Div className="lt-comp-card-base__caption">LanguageTool</Div>
				)}
			</Div>
			<Div className="lt-comp-card-base__header__right">
				{shouldUpsell && (
					<Span className="lt-comp-card-base__badge" data-lt-testid="badge-basic" onClick={handleBadgeClick}>
						Basic
					</Span>
				)}
				<Div
					className="lt-comp-card-base__btn lt-icon__close_small"
					onClick={handleClose}
					data-lt-testid="card-close"
				>
					<Span className="lt-comp-card-base__btn__label">{i18n.close}</Span>
				</Div>
			</Div>
		</Div>
	);
};

const CardBase = forwardRef<CardBaseRef, React.PropsWithChildren<Props>>(function CardBase(
	{
		canChangeMode: initialCanChangeMode,
		cardId,
		root,
		mode,
		type,
		isPremium,
		disablePremiumTeaser,
		className,
		keyboardNavigationEnabled,
		keyboardEventTarget,
		backdropRoot,
		canSeeToolbox,
		onModeChange,
		onClose,
		onPremiumClick,
		onDetachCard,
		updatePosition,
		moveIntoViewport,
		children,
	},
	ref
) {
	const cardElementRef = useRef<HTMLElement>(null);
	const dragHandleRef = useRef<HTMLElement>(null);
	const [cardType, setCardType] = useState<CardType>(type);
	const [canChangeMode, setCanChangeMode] = useState(initialCanChangeMode);
	const [draggableState, draggableApi] = useDraggable(cardElementRef.current, dragHandleRef.current, backdropRoot);
	const updateCardPosition = useCallback(
		() => updatePosition?.(cardElementRef.current, draggableState.isDetached),
		[updatePosition, draggableState.isDetached]
	);
	const moveCardIntoViewport = useCallback(() => {
		moveIntoViewport(cardElementRef.current);
		draggableApi.current.destroyDomMeasurementCache();
	}, [moveIntoViewport, draggableApi]);

	useImperativeHandle<object, CardBaseRef>(
		ref,
		() => ({
			updatePosition: updateCardPosition,
			updateCardType: setCardType,
			updateCanChangeMode: setCanChangeMode,
			// TODO: currently only used in the QB add-on
			updateSentenceNavigationVisibility: () => undefined,
		}),
		[updateCardPosition]
	);

	useEffect(() => {
		if (draggableState.isDetached) {
			onDetachCard();
		}
	}, [draggableState.isDetached, onDetachCard]);

	useUpdatePositionOnModeChange(mode, updateCardPosition);

	if (isUndefined(mode)) {
		return (
			<LtCompCardBase
				className={classes("notranslate", className, "lt-comp-card-base--narrow")}
				data-lt-testid="card-container"
				ref={cardElementRef}
			>
				<Div className="lt-comp-card-base__header">
					<Div className="lt-comp-card-base__header__left">
						<Div className="lt-comp-card-base__logo" />
						<Div className="lt-comp-card-base__caption">LanguageTool</Div>
					</Div>
				</Div>
				{children}
			</LtCompCardBase>
		);
	}

	return (
		<KeyboardNavigation
			enableKeyboard={keyboardNavigationEnabled}
			keyboardEventTarget={keyboardEventTarget}
			root={root}
			mode={mode}
			onClose={onClose}
		>
			<BaseCardContextProvider
				value={{
					isDetached: draggableState.isDetached,
					adjustPosition: draggableApi.current.adjustPosition,
					updateCardPosition,
					moveCardIntoViewport,
				}}
			>
				<LtCompCardBase
					className={classes(
						"notranslate",
						className,
						draggableState.isDraggable && "lt-comp-card-base--draggable",
						draggableState.isDragging && "lt-comp-card-base--dragging",
						draggableState.isDetached && "lt-comp-card-base--detached",
						draggableState.isInSnapProximity && "lt-comp-card-base--in-snap-proximity",
						draggableState.isResetting && "lt-comp-card-base--resetting",
						cardType === "wide" && "lt-comp-card-base--wide",
						cardType === "narrow" && "lt-comp-card-base--narrow"
					)}
					data-lt-testid="card-container"
					ref={cardElementRef}
				>
					<DragHandle ref={dragHandleRef} mode={mode} />
					<Header
						canChangeMode={canChangeMode}
						canSeeToolbox={canSeeToolbox}
						cardId={cardId}
						disablePremiumTeaser={disablePremiumTeaser}
						isPremium={isPremium}
						mode={mode}
						onClose={onClose}
						onModeChange={onModeChange}
						onPremiumClick={onPremiumClick}
					/>
					{keyboardNavigationEnabled && mode !== "toolbox" && (
						<KeyboardNavigationHint className="lt-comp-editor-card__keyboard-hint" />
					)}
					{children}
				</LtCompCardBase>
			</BaseCardContextProvider>
		</KeyboardNavigation>
	);
});

export default CardBase;
