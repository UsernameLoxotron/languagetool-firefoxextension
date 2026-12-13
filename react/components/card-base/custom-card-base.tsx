import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";
import { isNumber } from "@advanced-toolbox/utils";
import { elementFactory } from "../../index";
import { classes } from "../../../common/utils";
import ExtnConfig, { ConfigKey } from "../../../init/config";
import {
	useUpdatePositionOnModeChange,
	useDeferInitialUpdatePosition,
	BaseCardContextProvider,
	useDraggable,
} from "./hooks";
import type { CardBaseRef } from "./types";
import { DragHandle } from "./drag-handle";
import type { Props as CardBaseProps } from "./card-base";

export type { CardType, CardBaseRef } from "./types";

export interface CustomCardBaseProps extends Pick<CardBaseProps, "className" | "mode"> {
	isHidden?: boolean;
	borderRadius: number | undefined;
	onToolboxSentenceNavigationVisibilityChange: (isVisible: boolean) => void;
}

type Props = CustomCardBaseProps &
	Pick<CardBaseProps, "backdropRoot" | "updatePosition" | "onDetachCard" | "moveIntoViewport">;

const LtCompCardBase = elementFactory("comp-card-base");

const extnPrefix = ExtnConfig.get(ConfigKey.EXTN_PREFIX);

const CustomCardBase = forwardRef<CardBaseRef, React.PropsWithChildren<Props>>(function CardBase(
	{
		updatePosition,
		onDetachCard,
		moveIntoViewport,
		onToolboxSentenceNavigationVisibilityChange,
		children,
		isHidden,
		mode,
		borderRadius,
		backdropRoot,
		className,
	},
	ref
) {
	const cardElementRef = useRef<HTMLElement>(null);
	const dragHandleRef = useRef<HTMLElement>(null);
	const dataModeAttr = mode ? { "data-qb-mode": mode } : undefined;
	const [draggableState, draggableApi] = useDraggable(cardElementRef.current, dragHandleRef.current, backdropRoot);
	const styleAttr = {
		style: {
			[`--${extnPrefix}-comp-card-base-border-radius`]: isNumber(borderRadius) ? `${borderRadius}px` : null,
		} as React.CSSProperties,
	};

	const updateCardPosition = useCallback(() => {
		updatePosition?.(cardElementRef.current, draggableState.isDetached);
	}, [updatePosition, draggableState.isDetached]);
	const moveCardIntoViewport = useCallback(() => {
		moveIntoViewport(cardElementRef.current);
		draggableApi.current.destroyDomMeasurementCache();
	}, [moveIntoViewport, draggableApi]);

	useImperativeHandle<object, CardBaseRef>(
		ref,
		() => ({
			updatePosition: updateCardPosition,
			updateCardType: () => undefined,
			updateCanChangeMode: () => undefined,
			updateSentenceNavigationVisibility: onToolboxSentenceNavigationVisibilityChange,
		}),
		[updateCardPosition]
	);

	useEffect(() => {
		if (draggableState.isDetached) {
			onDetachCard();
		}
	}, [draggableState.isDetached, onDetachCard]);

	useUpdatePositionOnModeChange(mode, updateCardPosition);
	useDeferInitialUpdatePosition(cardElementRef.current, updateCardPosition);

	return (
		<BaseCardContextProvider
			value={{
				isDetached: draggableState.isDetached,
				adjustPosition: draggableApi.current.adjustPosition,
				updateCardPosition,
				moveCardIntoViewport,
			}}
		>
			<LtCompCardBase
				{...dataModeAttr}
				{...styleAttr}
				ref={cardElementRef}
				className={classes(className, isHidden && `${extnPrefix}-comp-card-base--hidden`)}
			>
				<DragHandle ref={dragHandleRef} mode={mode} />
				{children}
			</LtCompCardBase>
		</BaseCardContextProvider>
	);
});

export default CustomCardBase;
